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
import { publishAlert } from '../lib/sns.js';
import type { NGO, SurplusBatch, SurplusBatchStatus } from '../types/models.js';

type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type NgoRecord = NGO & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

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

  if (batch.status === 'CLAIMED' || batch.status === 'EXPIRED') {
    return {
      batchId,
      status: batch.status,
      escalationCount: batch.escalationCount,
    };
  }

  const updatedAt = new Date().toISOString();

  let updated: SurplusBatchRecord | null;
  try {
    updated = await updateRecord<SurplusBatchRecord>({
      Key: Keys.batch(batchId),
      UpdateExpression:
        'SET #status = :escalated, escalationCount = if_not_exists(escalationCount, :zero) + :inc, GSI1PK = :gsiEscalated, updatedAt = :updatedAt',
      ConditionExpression: '#status <> :claimed AND #status <> :expired',
      ExpressionAttributeNames: {
        '#status': 'status',
      },
      ExpressionAttributeValues: {
        ':escalated': 'ESCALATED',
        ':claimed': 'CLAIMED',
        ':expired': 'EXPIRED',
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
      };
    }
    throw error;
  }

  const escalationCount = updated?.escalationCount ?? batch.escalationCount + 1;
  const backupNgos = await queryByGsi<NgoRecord>(`NGO#${batch.city}`, 'BACKUP');
  const activeBackups = backupNgos.filter((ngo) => ngo.isActive).length;

  await publishAlert({
    subject: `DaawatDrop Backup Escalation #${escalationCount}: ${batch.city}`,
    message: `Surplus batch ${batchId} (${batch.totalKg} kg at ${batch.venue}, ${batch.city}) remains unclaimed; escalating to backup NGOs (${activeBackups} active).`,
  });

  return {
    batchId,
    status: 'ESCALATED',
    escalationCount,
  };
};
