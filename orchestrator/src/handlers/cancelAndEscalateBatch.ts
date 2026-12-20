/**
 * POST /surplus/{batchId}/cancel-and-escalate handler: releases a claimed pickup, excludes the NGO,
 * alerts eligible backup/primary NGOs via SES, and restarts the Step Functions escalation timer.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  Keys,
  getRecord,
  isConditionalCheckFailed,
  queryByGsi,
  stripDynamoKeys,
  updateRecord,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { buildClaimUrl, sendSurplusEmail } from '../lib/email.js';
import { HttpError, handleHttpError, jsonResponse, parseJsonBody } from '../lib/http.js';
import { startRescueWorkflow, stopRescueWorkflow } from '../lib/sfn.js';
import type { CancellationHistoryEntry, Event, NGO, SurplusBatch } from '../types/models.js';

type EventRecord = Event & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type NgoRecord = NGO & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

const DEFAULT_WAIT_SECONDS = 30;
const MAX_WAIT_SECONDS = 86400;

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

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const batchId = event.pathParameters?.batchId?.trim();
    if (!batchId) {
      throw new HttpError(400, 'Missing batchId path parameter.');
    }

    const body = event.body
      ? parseJsonBody<{ reason?: unknown; waitSeconds?: unknown }>(event.body)
      : {};
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 240)
        : undefined;
    const waitSeconds = resolveWaitSeconds(body.waitSeconds);

    const existing = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
    if (!existing) {
      throw new HttpError(404, `Surplus batch ${batchId} not found.`);
    }

    if (existing.status !== 'CLAIMED' || !existing.claimedByNgoId) {
      return jsonResponse(409, {
        message: `Only a CLAIMED batch can be cancelled and escalated (current status: ${existing.status}).`,
        error: `Only a CLAIMED batch can be cancelled and escalated (current status: ${existing.status}).`,
        status: existing.status,
      });
    }

    const now = new Date().toISOString();
    const releasedNgoId = existing.claimedByNgoId;
    const nextExcluded = Array.from(new Set([...(existing.excludedNgoIds ?? []), releasedNgoId]));
    const historyEntry: CancellationHistoryEntry = {
      ngoId: releasedNgoId,
      ...(existing.claimedByNgoName ? { ngoName: existing.claimedByNgoName } : {}),
      cancelledAt: now,
      ...(reason ? { reason } : {}),
    };
    const nextHistory = [...(existing.cancellationHistory ?? []), historyEntry];

    let updated: SurplusBatchRecord | null;
    try {
      updated = await updateRecord<SurplusBatchRecord>({
        Key: Keys.batch(batchId),
        UpdateExpression:
          'SET #status = :escalated, GSI1PK = :gsiEscalated, escalationCount = if_not_exists(escalationCount, :zero) + :inc, excludedNgoIds = :excludedNgoIds, cancellationHistory = :cancellationHistory, updatedAt = :updatedAt REMOVE claimedByNgoId, claimedByNgoName, claimedAt',
        ConditionExpression: '#status = :claimed',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':escalated': 'ESCALATED',
          ':claimed': 'CLAIMED',
          ':gsiEscalated': `CITY#${existing.city}#ESCALATED`,
          ':zero': 0,
          ':inc': 1,
          ':excludedNgoIds': nextExcluded,
          ':cancellationHistory': nextHistory,
          ':updatedAt': now,
        },
      });
    } catch (error) {
      if (isConditionalCheckFailed(error)) {
        const latest = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
        return jsonResponse(409, {
          message: `Batch is no longer CLAIMED (current status: ${latest?.status ?? existing.status}).`,
          error: `Batch is no longer CLAIMED (current status: ${latest?.status ?? existing.status}).`,
          status: latest?.status ?? existing.status,
        });
      }
      throw error;
    }

    if (!updated) {
      throw new HttpError(404, `Surplus batch ${batchId} not found.`);
    }

    const newEscalationCount = updated.escalationCount ?? existing.escalationCount + 1;
    await stopRescueWorkflow(
      existing.executionArn,
      'Pickup cancelled by host; re-escalating batch',
    );

    const [backupNgos, primaryNgos, parentEvent] = await Promise.all([
      queryByGsi<NgoRecord>(`NGO#${existing.city}`, 'BACKUP'),
      queryByGsi<NgoRecord>(`NGO#${existing.city}`, 'PRIMARY'),
      getRecord<EventRecord>(Keys.event(existing.eventId)).catch(() => null),
    ]);

    const excludedSet = new Set(nextExcluded);
    const prevEscalatedSet = new Set(existing.escalatedNgoIds ?? []);

    const eligibleBackups = backupNgos
      .filter((ngo) => ngo.isActive !== false && !excludedSet.has(ngo.ngoId))
      .map((ngo) => ({ ngo, email: getNgoEmail(ngo) }))
      .filter((entry): entry is { ngo: NgoRecord; email: string } => Boolean(entry.email));

    const unnotifiedBackups = eligibleBackups.filter(({ ngo }) => !prevEscalatedSet.has(ngo.ngoId));

    const eligiblePrimaries = primaryNgos
      .filter((ngo) => ngo.isActive !== false && !excludedSet.has(ngo.ngoId))
      .map((ngo) => ({ ngo, email: getNgoEmail(ngo) }))
      .filter((entry): entry is { ngo: NgoRecord; email: string } => Boolean(entry.email));

    // Prefer un-notified BACKUP NGOs first, then fall back to remaining non-excluded PRIMARY NGOs
    const recipients = unnotifiedBackups.length > 0 ? unnotifiedBackups : eligiblePrimaries;

    const escalationReason = reason
      ? `A previous pickup was cancelled (${reason}), so this batch is open again.`
      : 'A previous pickup was cancelled, so this batch is open again.';

    const emailResults = await Promise.allSettled(
      recipients.map(({ ngo, email }) =>
        sendSurplusEmail({
          toEmail: email,
          ngoName: ngo.name,
          batchId,
          eventName: parentEvent?.name ?? existing.venue,
          venue: existing.venue,
          city: existing.city,
          totalKg: existing.totalKg,
          estimatedServings: existing.estimatedServings,
          items: existing.items,
          pickupWindowEnd: existing.pickupWindowEnd,
          claimUrl: buildClaimUrl(batchId, ngo.ngoId),
          isEscalation: true,
          escalationCount: newEscalationCount,
          escalationReason,
        }),
      ),
    );

    const notifiedNgoIds = recipients
      .filter((_, idx) => {
        const result = emailResults[idx];
        return result?.status === 'fulfilled' && result.value.sent;
      })
      .map(({ ngo }) => ngo.ngoId);
    const notifiedCount = notifiedNgoIds.length;

    const workflow = await startRescueWorkflow({
      batchId,
      city: existing.city,
      venue: existing.venue,
      waitSeconds,
      maxEscalationCount: newEscalationCount + 2,
      eventId: existing.eventId,
      estimatedServings: existing.estimatedServings,
      notifiedCount,
      notifiedNgoIds,
    });

    const mergedEscalatedIds = Array.from(
      new Set([...(existing.escalatedNgoIds ?? []), ...notifiedNgoIds]),
    );

    const setClauses = ['updatedAt = :updatedAt'];
    const exprValues: Record<string, unknown> = {
      ':updatedAt': new Date().toISOString(),
      ':claimed': 'CLAIMED',
      ':delivered': 'DELIVERED',
      ':expired': 'EXPIRED',
    };

    if (workflow.executionArn) {
      setClauses.push('executionArn = :executionArn');
      exprValues[':executionArn'] = workflow.executionArn;
    }
    if (notifiedNgoIds.length > 0) {
      setClauses.push('escalatedNgoIds = :escalatedNgoIds');
      exprValues[':escalatedNgoIds'] = mergedEscalatedIds;
    }

    let finalBatch = updated;
    if (workflow.executionArn || notifiedNgoIds.length > 0) {
      try {
        const refreshed = await updateRecord<SurplusBatchRecord>({
          Key: Keys.batch(batchId),
          UpdateExpression: `SET ${setClauses.join(', ')}`,
          ConditionExpression:
            '#status <> :claimed AND #status <> :delivered AND #status <> :expired',
          ExpressionAttributeNames: { '#status': 'status' },
          ExpressionAttributeValues: exprValues,
        });
        if (refreshed) finalBatch = refreshed;
      } catch (error) {
        if (!isConditionalCheckFailed(error)) {
          throw error;
        }
      }
    }

    return jsonResponse(200, {
      batch: stripDynamoKeys(finalBatch),
      notifiedCount,
      notifiedNgoIds,
      excludedNgoIds: nextExcluded,
    });
  } catch (error) {
    return handleHttpError(error);
  }
};
