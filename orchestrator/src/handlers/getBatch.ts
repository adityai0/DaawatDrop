/**
 * GET /surplus/{batchId} handler: retrieves surplus batch details and current claim/escalation state.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  Keys,
  getRecord,
  stripDynamoKeys,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { HttpError, handleHttpError, jsonResponse } from '../lib/http.js';
import type { SurplusBatch } from '../types/models.js';

type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const batchId = event.pathParameters?.batchId?.trim();
    if (!batchId) {
      throw new HttpError(400, 'Missing batchId path parameter.');
    }

    const record = await getRecord<SurplusBatchRecord>(Keys.batch(batchId));
    if (!record) {
      throw new HttpError(404, `Surplus batch ${batchId} not found.`);
    }

    return jsonResponse(200, {
      batch: stripDynamoKeys(record),
    });
  } catch (error) {
    return handleHttpError(error);
  }
};
