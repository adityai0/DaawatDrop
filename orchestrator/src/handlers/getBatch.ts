/**
 * GET /surplus/{batchId} handler: retrieves surplus batch details and current claim/escalation state.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { getRecord } from '../lib/dynamo.js';
import type { SurplusBatch } from '../types/models.js';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const batchId = event.pathParameters?.batchId ?? 'unknown-batch';

  // TODO: Fetch the batch from DynamoDB and return 404 when no matching record exists
  const batch = await getRecord<SurplusBatch & Record<string, unknown>>({
    PK: `BATCH#${batchId}`,
    SK: 'METADATA',
  });

  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Surplus batch fetched (stub)',
      batchId,
      batch: batch ?? {
        batchId,
        status: 'AVAILABLE',
      },
    }),
  };
};
