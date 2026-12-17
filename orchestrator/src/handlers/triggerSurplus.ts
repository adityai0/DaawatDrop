/**
 * POST /surplus handler: logs a surplus food batch, sends an alert, and launches the Step Functions rescue workflow.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { putRecord } from '../lib/dynamo.js';
import { startRescueWorkflow } from '../lib/sfn.js';
import { publishAlert } from '../lib/sns.js';
import type { SurplusBatch } from '../types/models.js';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const payload = (event.body ? JSON.parse(event.body) : {}) as Partial<SurplusBatch>;
  const now = new Date().toISOString();
  const batchId = payload.batchId ?? `batch-${Date.now()}`;
  const eventId = payload.eventId ?? 'evt-placeholder';

  // TODO: Validate foodSummary, estimatedServings, and pickupWindowEnd before writing to DynamoDB
  const batch: SurplusBatch = {
    batchId,
    eventId,
    foodSummary: payload.foodSummary ?? 'Mixed vegetarian wedding buffet',
    estimatedServings: payload.estimatedServings ?? 0,
    dietaryNotes: payload.dietaryNotes,
    pickupWindowEnd: payload.pickupWindowEnd ?? now,
    status: 'AVAILABLE',
    escalationCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await putRecord({
    PK: `BATCH#${batchId}`,
    SK: 'METADATA',
    ...batch,
  });

  // TODO: Keep initial SNS alert inside Step Functions (NotifyInitialNGO) or emit pre-dispatch audit event
  await publishAlert({
    subject: 'DaawatDrop Surplus Batch Created',
    message: `Surplus batch ${batchId} for event ${eventId} logged.`,
  });

  const workflow = await startRescueWorkflow({
    batchId,
    eventId,
    estimatedServings: batch.estimatedServings,
  });

  return {
    statusCode: 201,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Surplus rescue triggered (stub)',
      batch,
      executionArn: workflow.executionArn,
    }),
  };
};
