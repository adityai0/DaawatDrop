/**
 * POST /surplus/{batchId}/deliver handler: marks a claimed surplus batch and its parent event as DELIVERED.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  Keys,
  getRecord,
  isConditionalCheckFailed,
  stripDynamoKeys,
  updateRecord,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { HttpError, handleHttpError, jsonResponse } from '../lib/http.js';
import { stopRescueWorkflow } from '../lib/sfn.js';
import type { SurplusBatch } from '../types/models.js';

type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const batchId = event.pathParameters?.batchId?.trim();
    if (!batchId) {
      throw new HttpError(400, 'Missing batchId path parameter.');
    }

    const existing = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
    if (!existing) {
      throw new HttpError(404, `Surplus batch ${batchId} not found.`);
    }

    const deliveredAt = new Date().toISOString();

    let updated: SurplusBatchRecord | null;
    try {
      updated = await updateRecord<SurplusBatchRecord>({
        Key: Keys.batch(batchId),
        UpdateExpression:
          'SET #status = :delivered, deliveredAt = :deliveredAt, updatedAt = :deliveredAt, GSI1PK = :gsiDelivered',
        ConditionExpression: '#status = :claimed',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':delivered': 'DELIVERED',
          ':claimed': 'CLAIMED',
          ':deliveredAt': deliveredAt,
          ':gsiDelivered': `CITY#${existing.city}#DELIVERED`,
        },
      });
    } catch (error) {
      if (isConditionalCheckFailed(error)) {
        const latest = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
        return jsonResponse(409, {
          message: `Batch must be CLAIMED to confirm delivery (current status: ${latest?.status ?? existing.status}).`,
          error: `Batch must be CLAIMED to confirm delivery (current status: ${latest?.status ?? existing.status}).`,
          status: latest?.status ?? existing.status,
        });
      }
      throw error;
    }

    if (!updated) {
      throw new HttpError(404, `Surplus batch ${batchId} not found.`);
    }

    // Keep activeBatchId on the parent event so refresh shows the delivered receipt and blocks duplicates
    await updateRecord({
      Key: Keys.event(existing.eventId),
      UpdateExpression: 'SET #status = :delivered, updatedAt = :deliveredAt',
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeNames: {
        '#status': 'status',
      },
      ExpressionAttributeValues: {
        ':delivered': 'DELIVERED',
        ':deliveredAt': deliveredAt,
      },
    }).catch((err) => {
      if (!isConditionalCheckFailed(err)) {
        throw err;
      }
    });

    await stopRescueWorkflow(updated.executionArn, 'Pickup delivery confirmed by host');

    return jsonResponse(200, {
      batch: stripDynamoKeys(updated),
    });
  } catch (error) {
    return handleHttpError(error);
  }
};
