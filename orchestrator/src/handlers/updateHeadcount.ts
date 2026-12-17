/**
 * PATCH /events/{eventId}/headcount handler: records live guest turnout to estimate surplus food early.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { updateRecord } from '../lib/dynamo.js';

interface UpdateHeadcountPayload {
  actualHeadcount?: number;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const eventId = event.pathParameters?.eventId ?? 'unknown-event';
  const payload = (event.body ? JSON.parse(event.body) : {}) as UpdateHeadcountPayload;
  const actualHeadcount = payload.actualHeadcount ?? 0;

  // TODO: Validate eventId and positive integer actualHeadcount, then recompute surplus forecast
  await updateRecord({
    Key: { PK: `EVENT#${eventId}`, SK: 'METADATA' },
    UpdateExpression: 'SET actualHeadcount = :count, updatedAt = :updatedAt',
    ExpressionAttributeValues: {
      ':count': actualHeadcount,
      ':updatedAt': new Date().toISOString(),
    },
  });

  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Headcount updated (stub)',
      eventId,
      actualHeadcount,
    }),
  };
};
