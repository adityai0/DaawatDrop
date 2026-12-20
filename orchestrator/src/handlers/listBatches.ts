/**
 * Read handler for the NGO map and rescue feed: queries surplus batches via GSI1.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  queryByGsi,
  stripDynamoKeys,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import { HttpError, handleHttpError, jsonResponse } from '../lib/http.js';
import type { SurplusBatch, SurplusBatchStatus } from '../types/models.js';

type SurplusBatchRecord = SurplusBatch &
  DynamoRecordKey &
  Required<DynamoGsiKey> &
  Record<string, unknown>;

const VALID_BATCH_STATUSES = new Set<SurplusBatchStatus>([
  'AVAILABLE',
  'ESCALATED',
  'CLAIMED',
  'DELIVERED',
  'EXPIRED',
]);
const DEFAULT_CITY = process.env.DEFAULT_CITY ?? 'Jabalpur';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    if (event.routeKey !== 'GET /surplus' && event.rawPath !== '/surplus') {
      throw new HttpError(404, `Unsupported route: ${event.routeKey}`);
    }

    const query = event.queryStringParameters;
    const city = query?.city?.trim() || DEFAULT_CITY;
    const rawStatus = (query?.status?.trim() || 'AVAILABLE').toUpperCase() as SurplusBatchStatus;

    if (!VALID_BATCH_STATUSES.has(rawStatus)) {
      throw new HttpError(
        400,
        `Invalid status "${rawStatus}". Expected one of AVAILABLE, ESCALATED, CLAIMED, DELIVERED, EXPIRED.`,
      );
    }

    const records = await queryByGsi<SurplusBatchRecord>(`CITY#${city}#${rawStatus}`);
    const batches = records.map((record) => stripDynamoKeys(record));

    return jsonResponse(200, {
      batches,
      count: batches.length,
      city,
      status: rawStatus,
    });
  } catch (error) {
    return handleHttpError(error);
  }
};
