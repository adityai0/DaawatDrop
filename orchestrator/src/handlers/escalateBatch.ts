/**
 * Step Functions task handler: atomically escalates unclaimed surplus batches and alerts backup NGOs.
 */

import type { Handler } from 'aws-lambda';
import {
  Keys,
  getRecord,
  isConditionalCheckFailed,
  queryByGsi,
  updateRecord,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { buildClaimUrl, sendSurplusEmail } from '../lib/email.js';
import type { Event, NGO, SurplusBatch, SurplusBatchStatus } from '../types/models.js';

type EventRecord = Event & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type NgoRecord = NGO & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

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

export interface EscalationTaskInput {
  batchId: string;
  city?: string;
  venue?: string;
  escalation?: {
    escalationCount?: number;
  };
}

export interface EscalationTaskOutput {
  batchId: string;
  status: SurplusBatchStatus;
  escalationCount: number;
  escalatedNgoIds: string[];
}

export const handler: Handler<EscalationTaskInput, EscalationTaskOutput> = async (event) => {
  const batchId = event.batchId?.trim();
  if (!batchId) {
    throw new Error('batchId is required for escalateBatch task.');
  }

  const batch = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
  if (!batch) {
    throw new Error(`Surplus batch ${batchId} not found.`);
  }

  if (batch.status === 'CLAIMED' || batch.status === 'EXPIRED' || batch.status === 'DELIVERED') {
    return {
      batchId,
      status: batch.status,
      escalationCount: batch.escalationCount,
      escalatedNgoIds: batch.escalatedNgoIds ?? [],
    };
  }

  const updatedAt = new Date().toISOString();

  let updated: SurplusBatchRecord | null;
  try {
    updated = await updateRecord<SurplusBatchRecord>({
      Key: Keys.batch(batchId),
      UpdateExpression:
        'SET #status = :escalated, escalationCount = if_not_exists(escalationCount, :zero) + :inc, GSI1PK = :gsiEscalated, updatedAt = :updatedAt',
      ConditionExpression:
        '#status <> :claimed AND #status <> :expired AND #status <> :delivered',
      ExpressionAttributeNames: {
        '#status': 'status',
      },
      ExpressionAttributeValues: {
        ':escalated': 'ESCALATED',
        ':claimed': 'CLAIMED',
        ':expired': 'EXPIRED',
        ':delivered': 'DELIVERED',
        ':zero': 0,
        ':inc': 1,
        ':gsiEscalated': `CITY#${batch.city}#ESCALATED`,
        ':updatedAt': updatedAt,
      },
    });
  } catch (error) {
    if (isConditionalCheckFailed(error)) {
      const latest = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
      return {
        batchId,
        status: latest?.status ?? 'CLAIMED',
        escalationCount: latest?.escalationCount ?? batch.escalationCount,
        escalatedNgoIds: latest?.escalatedNgoIds ?? batch.escalatedNgoIds ?? [],
      };
    }
    throw error;
  }

  const escalationCount = updated?.escalationCount ?? batch.escalationCount + 1;
  const [backupNgos, parentEvent] = await Promise.all([
    queryByGsi<NgoRecord>(`NGO#${batch.city}`, 'BACKUP'),
    getRecord<EventRecord>(Keys.event(batch.eventId)).catch(() => null),
  ]);

  const excludedSet = new Set(updated?.excludedNgoIds ?? batch.excludedNgoIds ?? []);
  const activeBackups = backupNgos.filter(
    (ngo) => ngo.isActive !== false && !excludedSet.has(ngo.ngoId),
  );
  const backupRecipients = activeBackups
    .map((ngo) => ({ ngo, email: getNgoEmail(ngo) }))
    .filter((entry): entry is { ngo: NgoRecord; email: string } => Boolean(entry.email));

  const emailResults = await Promise.allSettled(
    backupRecipients.map(({ ngo, email }) =>
      sendSurplusEmail({
        toEmail: email,
        ngoName: ngo.name,
        batchId,
        eventName: parentEvent?.name ?? batch.venue,
        venue: batch.venue,
        city: batch.city,
        totalKg: batch.totalKg,
        estimatedServings: batch.estimatedServings,
        items: batch.items,
        pickupWindowEnd: batch.pickupWindowEnd,
        claimUrl: buildClaimUrl(batchId, ngo.ngoId),
        isEscalation: true,
        escalationCount,
      }),
    ),
  );

  const newlyEscalatedIds = backupRecipients
    .filter((_, idx) => {
      const result = emailResults[idx];
      return result?.status === 'fulfilled' && result.value.sent;
    })
    .map(({ ngo }) => ngo.ngoId);

  const escalatedNgoIds = Array.from(
    new Set([...(updated?.escalatedNgoIds ?? batch.escalatedNgoIds ?? []), ...newlyEscalatedIds]),
  );

  if (newlyEscalatedIds.length > 0) {
    try {
      await updateRecord({
        Key: Keys.batch(batchId),
        UpdateExpression: 'SET escalatedNgoIds = :escalatedNgoIds, updatedAt = :updatedAt',
        ConditionExpression:
          '#status <> :claimed AND #status <> :expired AND #status <> :delivered',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':escalatedNgoIds': escalatedNgoIds,
          ':updatedAt': new Date().toISOString(),
          ':claimed': 'CLAIMED',
          ':expired': 'EXPIRED',
          ':delivered': 'DELIVERED',
        },
      });
    } catch (error) {
      if (!isConditionalCheckFailed(error)) {
        throw error;
      }
    }
  }

  return {
    batchId,
    status: 'ESCALATED',
    escalationCount,
    escalatedNgoIds,
  };
};
