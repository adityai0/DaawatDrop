/**
 * POST /surplus/{batchId}/claim handler: lets an NGO atomically claim an available surplus batch.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { updateRecord } from '../lib/dynamo.js';
import type { ClaimRequest } from '../types/models.js';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const batchId = event.pathParameters?.batchId ?? 'unknown-batch';
  const payload = (event.body ? JSON.parse(event.body) : {}) as Partial<ClaimRequest>;
  const claimedAt = new Date().toISOString();

  const claim: ClaimRequest = {
    ngoId: payload.ngoId ?? 'ngo-placeholder',
    volunteerName: payload.volunteerName,
    volunteerPhone: payload.volunteerPhone,
    pickupEtaMinutes: payload.pickupEtaMinutes,
  };

  // TODO: Implement DynamoDB conditional write (ConditionExpression: #status IN (:available, :escalated) AND attribute_not_exists(claimedByNgoId))
  //       to guarantee atomic first-responder locking and return HTTP 409 Conflict on ConditionalCheckFailedException.
  await updateRecord({
    Key: { PK: `BATCH#${batchId}`, SK: 'METADATA' },
    UpdateExpression: 'SET #status = :claimed, claimedByNgoId = :ngoId, claimedAt = :claimedAt',
    ExpressionAttributeNames: {
      '#status': 'status',
    },
    ExpressionAttributeValues: {
      ':claimed': 'CLAIMED',
      ':ngoId': claim.ngoId,
      ':claimedAt': claimedAt,
    },
  });

  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Surplus batch claimed (stub)',
      batchId,
      status: 'CLAIMED',
      claim,
      claimedAt,
    }),
  };
};
