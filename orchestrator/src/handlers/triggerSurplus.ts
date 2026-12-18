/**
 * POST /surplus handler: creates a surplus food batch from a wedding event and starts the Step Functions workflow.
 */

import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  Keys,
  getRecord,
  putRecord,
  updateRecord,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { HttpError, handleHttpError, jsonResponse, parseJsonBody } from '../lib/http.js';
import { calculateSuggestedSurplus } from '../lib/portionMath.js';
import { startRescueWorkflow } from '../lib/sfn.js';
import type { Event, SurplusBatch, SurplusItem } from '../types/models.js';

type EventRecord = Event & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type SurplusBatchRecord = SurplusBatch &
  DynamoRecordKey &
  Required<DynamoGsiKey> &
  Record<string, unknown>;

const DEFAULT_PICKUP_WINDOW_MS = 2 * 60 * 60 * 1000;
const DEFAULT_WAIT_SECONDS = 30;
const KG_PER_SERVING = 0.35;

function resolveWaitSeconds(override: unknown): number {
  if (override !== undefined) {
    if (typeof override !== 'number' || !Number.isInteger(override) || override <= 0) {
      throw new HttpError(400, 'waitSeconds must be a positive integer.');
    }
    return override;
  }

  const parsedEnv = Number(process.env.RESCUE_WAIT_SECONDS ?? DEFAULT_WAIT_SECONDS);
  if (!Number.isFinite(parsedEnv) || parsedEnv <= 0) {
    return DEFAULT_WAIT_SECONDS;
  }
  return Math.floor(parsedEnv);
}

function parseSurplusItems(value: unknown): SurplusItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, 'items must be a non-empty array when provided.');
  }

  return value.map((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      throw new HttpError(400, `items[${idx}] must be an object.`);
    }
    const { name, surplusKg, isVeg } = item as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim()) {
      throw new HttpError(400, `items[${idx}].name must be a non-empty string.`);
    }
    if (typeof surplusKg !== 'number' || !Number.isFinite(surplusKg) || surplusKg < 0) {
      throw new HttpError(400, `items[${idx}].surplusKg must be a non-negative number.`);
    }
    if (typeof isVeg !== 'boolean') {
      throw new HttpError(400, `items[${idx}].isVeg must be a boolean.`);
    }
    return { name: name.trim(), surplusKg, isVeg };
  });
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

    await putRecord(record, 'attribute_not_exists(PK)');

    // NotifyInitialNGO in Step Functions owns the initial SNS surplus alert
    const workflow = await startRescueWorkflow({
      batchId,
      city: parentEvent.city,
      venue: parentEvent.venue,
      waitSeconds,
    });

    if (workflow.executionArn) {
      const updatedAt = new Date().toISOString();
      await updateRecord({
        Key: Keys.batch(batchId),
        UpdateExpression: 'SET executionArn = :executionArn, updatedAt = :updatedAt',
        ExpressionAttributeValues: {
          ':executionArn': workflow.executionArn,
          ':updatedAt': updatedAt,
        },
      });
      batch.executionArn = workflow.executionArn;
      batch.updatedAt = updatedAt;
    }

    return jsonResponse(201, { batch });
  } catch (error) {
    return handleHttpError(error);
  }
};
