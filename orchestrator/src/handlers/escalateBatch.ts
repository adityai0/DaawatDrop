/**
 * Step Functions task handler: escalates unclaimed surplus batches to backup NGOs and tracks attempts.
 */

import type { Handler } from 'aws-lambda';
import { updateRecord } from '../lib/dynamo.js';
import { publishAlert } from '../lib/sns.js';

export interface EscalationTaskInput {
  batchId: string;
  eventId?: string;
  escalation?: {
    escalationCount?: number;
  };
}

export interface EscalationTaskOutput {
  batchId: string;
  escalated: boolean;
  escalationCount: number;
  status: 'ESCALATED';
  escalatedAt: string;
}

export const handler: Handler<EscalationTaskInput, EscalationTaskOutput> = async (event) => {
  const batchId = event.batchId ?? 'unknown-batch';
  const nextEscalationCount = (event.escalation?.escalationCount ?? 0) + 1;
  const escalatedAt = new Date().toISOString();

  // TODO: Query backup-tier NGOs in the event city and target escalation notifications by capacity/distance
  await updateRecord({
    Key: { PK: `BATCH#${batchId}`, SK: 'METADATA' },
    UpdateExpression:
      'SET #status = :escalated, escalationCount = :count, updatedAt = :escalatedAt',
    ExpressionAttributeNames: {
      '#status': 'status',
    },
    ExpressionAttributeValues: {
      ':escalated': 'ESCALATED',
      ':count': nextEscalationCount,
      ':escalatedAt': escalatedAt,
    },
  });

  await publishAlert({
    subject: `DaawatDrop Escalation #${nextEscalationCount}`,
    message: `Surplus batch ${batchId} remains unclaimed; escalating to backup NGOs.`,
  });

  return {
    batchId,
    escalated: true,
    escalationCount: nextEscalationCount,
    status: 'ESCALATED',
    escalatedAt,
  };
};
