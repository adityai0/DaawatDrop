/**
 * POST /surplus handler: creates a surplus food batch from a wedding event and starts the Step Functions workflow.
 */

import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  Keys,
  TABLE_NAME,
  getRecord,
  isTransactionCanceled,
  queryByGsi,
  transactWrite,
  updateRecord,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { buildClaimUrl, sendSurplusEmail } from '../lib/email.js';
import { HttpError, handleHttpError, jsonResponse, parseJsonBody } from '../lib/http.js';
import { calculateSuggestedSurplus } from '../lib/portionMath.js';
import { startRescueWorkflow } from '../lib/sfn.js';
import type { Event, NGO, SurplusBatch, SurplusItem } from '../types/models.js';

type EventRecord = Event & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type NgoRecord = NGO & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type SurplusBatchRecord = SurplusBatch &
  DynamoRecordKey &
  Required<DynamoGsiKey> &
  Record<string, unknown>;

function getNgoEmail(ngo: NGO & Record<string, unknown>): string | undefined {
  const raw =
    typeof ngo.contactEmail === 'string'
      ? ngo.contactEmail
      : typeof ngo.email === 'string'
        ? ngo.email
        : undefined;
  const trimmed = raw?.trim();
  return trimmed && trimmed.includes('@') ? trimmed : undefined;
}

const DEFAULT_PICKUP_WINDOW_MS = 2 * 60 * 60 * 1000;
const DEFAULT_WAIT_SECONDS = 30;
const MAX_WAIT_SECONDS = 86400;
const MAX_SURPLUS_ITEMS = 50;
const MAX_SURPLUS_KG = 50000;
const KG_PER_SERVING = 0.35;

function resolveWaitSeconds(override: unknown): number {
  if (override !== undefined) {
    if (
      typeof override !== 'number' ||
      !Number.isInteger(override) ||
      override < 1 ||
      override > MAX_WAIT_SECONDS
    ) {
      throw new HttpError(400, `waitSeconds must be an integer between 1 and ${MAX_WAIT_SECONDS}.`);
    }
    return override;
  }

  const parsedEnv = Number(process.env.RESCUE_WAIT_SECONDS ?? DEFAULT_WAIT_SECONDS);
  if (!Number.isFinite(parsedEnv) || parsedEnv < 1) {
    return DEFAULT_WAIT_SECONDS;
  }
  return Math.min(MAX_WAIT_SECONDS, Math.floor(parsedEnv));
}

function parseSurplusItems(value: unknown): SurplusItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, 'items must be a non-empty array when provided.');
  }
  if (value.length > MAX_SURPLUS_ITEMS) {
    throw new HttpError(400, `items must contain at most ${MAX_SURPLUS_ITEMS} entries.`);
  }

  return value.map((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      throw new HttpError(400, `items[${idx}] must be an object.`);
    }
    const { name, surplusKg, isVeg } = item as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
      throw new HttpError(400, `items[${idx}].name must be a non-empty string (max 120 chars).`);
    }
    if (
      typeof surplusKg !== 'number' ||
      !Number.isFinite(surplusKg) ||
      surplusKg < 0 ||
      surplusKg > MAX_SURPLUS_KG
    ) {
      throw new HttpError(400, `items[${idx}].surplusKg must be between 0 and ${MAX_SURPLUS_KG}.`);
    }
    if (typeof isVeg !== 'boolean') {
      throw new HttpError(400, `items[${idx}].isVeg must be a boolean.`);
    }
    return { name: name.trim(), surplusKg, isVeg };
  });
}

const BLOCKING_BATCH_STATUSES = new Set(['AVAILABLE', 'ESCALATED', 'CLAIMED', 'DELIVERED']);

async function buildConflictIfActiveBatchExists(
  parentEvent: EventRecord,
): Promise<{ status: number; body: Record<string, unknown> } | null> {
  if (!parentEvent.activeBatchId) {
    return null;
  }

  const activeBatch = await getRecord<SurplusBatchRecord>(Keys.batch(parentEvent.activeBatchId));
  if (!activeBatch || !BLOCKING_BATCH_STATUSES.has(activeBatch.status)) {
    return null;
  }

  const message =
    activeBatch.status === 'DELIVERED'
      ? 'Surplus for this event has already been delivered.'
      : `An active surplus batch (${activeBatch.status}) already exists for this event.`;

  return {
    status: 409,
    body: {
      message,
      error: message,
      activeBatchId: activeBatch.batchId,
      status: activeBatch.status,
    },
  };
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const body = parseJsonBody<Record<string, unknown>>(event.body);
    const eventId = typeof body.eventId === 'string' ? body.eventId.trim() : '';
    if (!eventId) {
      throw new HttpError(400, 'eventId is required.');
    }

    const waitSeconds = resolveWaitSeconds(body.waitSeconds);

    const parentEvent = await getRecord<EventRecord>(Keys.event(eventId));
    if (!parentEvent) {
      throw new HttpError(404, `Event ${eventId} not found.`);
    }

    const existingConflict = await buildConflictIfActiveBatchExists(parentEvent);
    if (existingConflict) {
      return jsonResponse(existingConflict.status, existingConflict.body);
    }

    let items: SurplusItem[];
    let totalKg: number;
    let estimatedServings: number;

    if (body.items !== undefined) {
      items = parseSurplusItems(body.items);
      totalKg = Number(items.reduce((sum, item) => sum + item.surplusKg, 0).toFixed(1));
      estimatedServings = Math.floor(totalKg / KG_PER_SERVING);
    } else {
      const suggested = calculateSuggestedSurplus(
        parentEvent.expectedHeadcount,
        parentEvent.actualHeadcount,
        parentEvent.plannedItems,
        parentEvent.tempC,
      );
      items = suggested.items;
      totalKg = suggested.totalKg;
      estimatedServings = suggested.estimatedServings;
    }

    if (totalKg <= 0) {
      throw new HttpError(
        400,
        'Calculated surplus is 0 kg; provide surplus items or update actualHeadcount first.',
      );
    }

    const nowMs = Date.now();
    const createdAt = new Date(nowMs).toISOString();

    let pickupWindowEnd: string;
    if (body.pickupWindowEnd !== undefined) {
      if (typeof body.pickupWindowEnd !== 'string' || !body.pickupWindowEnd.trim()) {
        throw new HttpError(400, 'pickupWindowEnd must be a valid ISO 8601 timestamp.');
      }
      const parsedEnd = Date.parse(body.pickupWindowEnd);
      if (!Number.isFinite(parsedEnd)) {
        throw new HttpError(400, 'pickupWindowEnd must be a valid ISO 8601 timestamp.');
      }
      pickupWindowEnd = new Date(parsedEnd).toISOString();
    } else {
      pickupWindowEnd = new Date(nowMs + DEFAULT_PICKUP_WINDOW_MS).toISOString();
    }

    const expiresAt = Math.floor(Date.parse(pickupWindowEnd) / 1000);
    const batchId = randomUUID();

    const batch: SurplusBatch = {
      batchId,
      eventId,
      venue: parentEvent.venue,
      city: parentEvent.city,
      location: parentEvent.location,
      items,
      totalKg,
      estimatedServings,
      pickupWindowEnd,
      expiresAt,
      status: 'AVAILABLE',
      escalationCount: 0,
      createdAt,
      updatedAt: createdAt,
    };

    const record: SurplusBatchRecord = {
      ...Keys.batch(batchId),
      GSI1PK: `CITY#${parentEvent.city}#AVAILABLE`,
      GSI1SK: createdAt,
      ...batch,
    };

    try {
      await transactWrite([
        {
          Put: {
            TableName: TABLE_NAME,
            Item: record,
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
        {
          Update: {
            TableName: TABLE_NAME,
            Key: Keys.event(eventId),
            UpdateExpression:
              'SET activeBatchId = :batchId, #status = :surplusActive, updatedAt = :now',
            ConditionExpression: parentEvent.activeBatchId
              ? 'attribute_exists(PK) AND activeBatchId = :prevBatchId'
              : 'attribute_exists(PK) AND attribute_not_exists(activeBatchId)',
            ExpressionAttributeNames: {
              '#status': 'status',
            },
            ExpressionAttributeValues: {
              ':batchId': batchId,
              ':surplusActive': 'SURPLUS_ACTIVE',
              ':now': createdAt,
              ...(parentEvent.activeBatchId ? { ':prevBatchId': parentEvent.activeBatchId } : {}),
            },
          },
        },
      ]);
    } catch (error) {
      if (isTransactionCanceled(error)) {
        const latestEvent = await getRecord<EventRecord>(Keys.event(eventId));
        if (latestEvent) {
          const conflict = await buildConflictIfActiveBatchExists(latestEvent);
          if (conflict) {
            return jsonResponse(conflict.status, conflict.body);
          }
        }
        return jsonResponse(409, {
          message: 'Another surplus batch was just triggered for this event. Please refresh.',
          error: 'Another surplus batch was just triggered for this event. Please refresh.',
          activeBatchId: latestEvent?.activeBatchId,
        });
      }
      throw error;
    }

    // Query active PRIMARY NGOs in the event city and send each a unique signed SES claim link
    const primaryNgos = await queryByGsi<NgoRecord>(`NGO#${parentEvent.city}`, 'PRIMARY');
    const primaryRecipients = primaryNgos
      .filter((ngo) => ngo.isActive !== false)
      .map((ngo) => ({ ngo, email: getNgoEmail(ngo) }))
      .filter((entry): entry is { ngo: NgoRecord; email: string } => Boolean(entry.email));

    const emailResults = await Promise.allSettled(
      primaryRecipients.map(({ ngo, email }) =>
        sendSurplusEmail({
          toEmail: email,
          ngoName: ngo.name,
          batchId,
          eventName: parentEvent.name,
          venue: parentEvent.venue,
          city: parentEvent.city,
          totalKg,
          estimatedServings,
          items,
          pickupWindowEnd,
          claimUrl: buildClaimUrl(batchId, ngo.ngoId),
          isEscalation: false,
        }),
      ),
    );

    const notifiedNgoIds = primaryRecipients
      .filter((_, idx) => {
        const result = emailResults[idx];
        return result?.status === 'fulfilled' && result.value.sent;
      })
      .map(({ ngo }) => ngo.ngoId);
    const notifiedCount = notifiedNgoIds.length;

    // Start Step Functions escalation timer after dispatching initial PRIMARY NGO SES emails
    const workflow = await startRescueWorkflow({
      batchId,
      city: parentEvent.city,
      venue: parentEvent.venue,
      waitSeconds,
      maxEscalationCount: 2,
      eventId,
      estimatedServings,
      notifiedCount,
      notifiedNgoIds,
    });

    if (workflow.executionArn || notifiedNgoIds.length > 0) {
      const updatedAt = new Date().toISOString();
      const setClauses = ['updatedAt = :updatedAt'];
      const expressionValues: Record<string, unknown> = { ':updatedAt': updatedAt };

      if (workflow.executionArn) {
        setClauses.push('executionArn = :executionArn');
        expressionValues[':executionArn'] = workflow.executionArn;
        batch.executionArn = workflow.executionArn;
      }

      if (notifiedNgoIds.length > 0) {
        setClauses.push('notifiedNgoIds = :notifiedNgoIds');
        expressionValues[':notifiedNgoIds'] = notifiedNgoIds;
        batch.notifiedNgoIds = notifiedNgoIds;
      }

      await updateRecord({
        Key: Keys.batch(batchId),
        UpdateExpression: `SET ${setClauses.join(', ')}`,
        ExpressionAttributeValues: expressionValues,
      });
      batch.updatedAt = updatedAt;
    }

    return jsonResponse(201, { batch, notifiedCount, notifiedNgoIds });
  } catch (error) {
    return handleHttpError(error);
  }
};
