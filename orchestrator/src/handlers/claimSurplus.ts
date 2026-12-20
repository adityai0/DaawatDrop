/**
 * POST /surplus/{batchId}/claim handler: atomically locks and claims an available surplus batch for an NGO.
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
import { verifyClaimToken } from '../lib/email.js';
import { HttpError, handleHttpError, jsonResponse, parseJsonBody } from '../lib/http.js';
import type { ClaimRequest, NGO, SurplusBatch } from '../types/models.js';

type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;
type NgoRecord = NGO & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const batchId = event.pathParameters?.batchId?.trim();
    if (!batchId) {
      throw new HttpError(400, 'Missing batchId path parameter.');
    }

    const body = parseJsonBody<Partial<ClaimRequest> & Record<string, unknown>>(event.body);
    const ngoId = typeof body.ngoId === 'string' ? body.ngoId.trim() : '';
    if (!ngoId || ngoId.length > 120) {
      throw new HttpError(400, 'ngoId is required and must be at most 120 characters.');
    }

    const sig = typeof body.sig === 'string' ? body.sig.trim() : '';
    if (!sig) {
      return jsonResponse(401, {
        message: 'A signed claim link signature (sig) is required.',
        error: 'A signed claim link signature (sig) is required.',
      });
    }

    if (!verifyClaimToken(batchId, ngoId, sig)) {
      return jsonResponse(403, {
        message: 'Invalid or tampered claim link signature.',
        error: 'Invalid or tampered claim link signature.',
      });
    }

    const [existing, ngoRecord] = await Promise.all([
      getRecord<SurplusBatchRecord>(Keys.batch(batchId)),
      getRecord<NgoRecord>(Keys.ngo(ngoId)),
    ]);

    if (!existing) {
      throw new HttpError(404, `Surplus batch ${batchId} not found.`);
    }

    if (!ngoRecord) {
      throw new HttpError(404, `NGO ${ngoId} not found.`);
    }

    if (ngoRecord.isActive === false) {
      return jsonResponse(403, {
        message: 'This NGO is inactive and cannot claim surplus pickups.',
        error: 'This NGO is inactive and cannot claim surplus pickups.',
      });
    }

    if (Array.isArray(existing.excludedNgoIds) && existing.excludedNgoIds.includes(ngoId)) {
      return jsonResponse(403, {
        message: 'This NGO was previously released from this pickup and cannot reclaim the batch.',
        error: 'This NGO was previously released from this pickup and cannot reclaim the batch.',
      });
    }

    // Always use the authoritative NGO name from DynamoDB instead of trusting client input
    const claimedByNgoName = ngoRecord.name;

    const claimedAt = new Date().toISOString();
    const epochNow = Math.floor(Date.now() / 1000);

    try {
      const updated = await updateRecord<SurplusBatchRecord>({
        Key: Keys.batch(batchId),
        UpdateExpression:
          'SET #status = :claimed, claimedByNgoId = :ngoId, claimedByNgoName = :ngoName, claimedAt = :claimedAt, updatedAt = :claimedAt, GSI1PK = :gsi1pk',
        ConditionExpression:
          'attribute_not_exists(claimedByNgoId) AND (#status = :available OR #status = :escalated) AND expiresAt > :epochNow AND (attribute_not_exists(excludedNgoIds) OR NOT contains(excludedNgoIds, :ngoId))',
        ExpressionAttributeNames: {
          '#status': 'status',
        },
        ExpressionAttributeValues: {
          ':claimed': 'CLAIMED',
          ':available': 'AVAILABLE',
          ':escalated': 'ESCALATED',
          ':ngoId': ngoId,
          ':ngoName': claimedByNgoName,
          ':claimedAt': claimedAt,
          ':epochNow': epochNow,
          ':gsi1pk': `CITY#${existing.city}#CLAIMED`,
        },
      });

      if (!updated) {
        throw new HttpError(404, `Surplus batch ${batchId} not found.`);
      }

      return jsonResponse(200, {
        batch: stripDynamoKeys(updated),
      });
    } catch (error) {
      if (isConditionalCheckFailed(error)) {
        throw new HttpError(
          409,
          `Surplus batch ${batchId} has already been claimed, expired, or is no longer available.`,
        );
      }
      throw error;
    }
  } catch (error) {
    return handleHttpError(error);
  }
};
