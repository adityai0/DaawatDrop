/**
 * Consolidated HTTP API Gateway v2 handler for DaawatDrop partner NGO CRUD and city/tier lookups.
 */

import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import {
  Keys,
  deleteRecord,
  getRecord,
  isConditionalCheckFailed,
  putRecord,
  queryByGsi,
  stripDynamoKeys,
  updateRecord,
  type DynamoGsiKey,
  type DynamoRecordKey,
} from '../lib/dynamo.js';
import {
  HttpError,
  handleHttpError,
  jsonResponse,
  parseEmailAddress,
  parseGeoPoint,
  parseJsonBody,
  requireNonEmptyString,
  requirePathParam,
} from '../lib/http.js';
import type { NGO, NgoTier } from '../types/models.js';

type NgoRecord = NGO & DynamoRecordKey & Required<DynamoGsiKey> & Record<string, unknown>;

const VALID_NGO_TIERS = new Set<NgoTier>(['PRIMARY', 'BACKUP']);

function parseNgoTier(value: unknown): NgoTier {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'tier must be PRIMARY or BACKUP.');
  }
  const normalized = value.trim().toUpperCase() as NgoTier;
  if (!VALID_NGO_TIERS.has(normalized)) {
    throw new HttpError(400, `Invalid tier "${value}". Expected PRIMARY or BACKUP.`);
  }
  return normalized;
}

function parseOptionalEmail(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string' && !value.trim()) return undefined;
  return parseEmailAddress(value, 'contactEmail');
}

function parseOptionalBoolean(value: unknown, field: string, defaultValue: boolean): boolean {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'boolean') {
    throw new HttpError(400, `${field} must be a boolean.`);
  }
  return value;
}

async function handleCreateNgo(rawBody: string | undefined) {
  const body = parseJsonBody<Record<string, unknown>>(rawBody);
  const name = requireNonEmptyString(body.name, 'name', 160);
  const city = requireNonEmptyString(body.city, 'city', 100);
  const tier = parseNgoTier(body.tier);
  const location = parseGeoPoint(body.location);
  const contactPhone = requireNonEmptyString(body.contactPhone, 'contactPhone', 32);
  const contactEmail = parseOptionalEmail(body.contactEmail);
  const isActive = parseOptionalBoolean(body.isActive, 'isActive', true);

  const ngoId = randomUUID();
  const newNgo: NGO = {
    ngoId,
    name,
    city,
    tier,
    location,
    contactPhone,
    ...(contactEmail !== undefined ? { contactEmail } : {}),
    isActive,
  };

  const record: NgoRecord = {
    ...Keys.ngo(ngoId),
    GSI1PK: `NGO#${city}`,
    GSI1SK: `${tier}#${ngoId}`,
    ...newNgo,
  };

  await putRecord(record, 'attribute_not_exists(PK)');

  return jsonResponse(201, { ngo: newNgo });
}

async function handleListNgos(query: Record<string, string | undefined> | undefined) {
  const city = query?.city?.trim();
  if (!city) {
    throw new HttpError(400, 'city query parameter is required.');
  }

  const tier = query?.tier !== undefined ? parseNgoTier(query.tier) : undefined;
  const records = await queryByGsi<NgoRecord>(`NGO#${city}`, tier);
  const items = records.map((record) => stripDynamoKeys(record));

  return jsonResponse(200, { ngos: items });
}

async function handleGetNgo(ngoIdParam: string | undefined) {
  const ngoId = requirePathParam(ngoIdParam, 'ngoId');
  const record = await getRecord<NgoRecord>(Keys.ngo(ngoId));
  if (!record) {
    throw new HttpError(404, `NGO ${ngoId} not found.`);
  }

  return jsonResponse(200, { ngo: stripDynamoKeys(record) });
}

async function handleUpdateNgo(ngoIdParam: string | undefined, rawBody: string | undefined) {
  const ngoId = requirePathParam(ngoIdParam, 'ngoId');
  const body = parseJsonBody<Record<string, unknown>>(rawBody);

  const existing = await getRecord<NgoRecord>(Keys.ngo(ngoId));
  if (!existing) {
    throw new HttpError(404, `NGO ${ngoId} not found.`);
  }

  const name =
    body.name !== undefined ? requireNonEmptyString(body.name, 'name', 160) : existing.name;
  const city =
    body.city !== undefined ? requireNonEmptyString(body.city, 'city', 100) : existing.city;
  const tier = body.tier !== undefined ? parseNgoTier(body.tier) : existing.tier;
  const location = body.location !== undefined ? parseGeoPoint(body.location) : existing.location;
  const contactPhone =
    body.contactPhone !== undefined
      ? requireNonEmptyString(body.contactPhone, 'contactPhone', 32)
      : existing.contactPhone;
  const isActive = parseOptionalBoolean(body.isActive, 'isActive', existing.isActive);

  const setClauses = [
    '#name = :name',
    'city = :city',
    'tier = :tier',
    '#location = :location',
    'contactPhone = :contactPhone',
    'isActive = :isActive',
  ];
  const expressionValues: Record<string, unknown> = {
    ':name': name,
    ':city': city,
    ':tier': tier,
    ':location': location,
    ':contactPhone': contactPhone,
    ':isActive': isActive,
  };
  const removeClauses: string[] = [];

  if (body.contactEmail !== undefined) {
    if (
      body.contactEmail === null ||
      (typeof body.contactEmail === 'string' && !body.contactEmail.trim())
    ) {
      removeClauses.push('contactEmail');
    } else if (typeof body.contactEmail === 'string') {
      setClauses.push('contactEmail = :contactEmail');
      expressionValues[':contactEmail'] = parseEmailAddress(body.contactEmail, 'contactEmail');
    } else {
      throw new HttpError(400, 'contactEmail must be a string or null.');
    }
  }

  if (city !== existing.city || tier !== existing.tier) {
    setClauses.push('GSI1PK = :gsi1pk', 'GSI1SK = :gsi1sk');
    expressionValues[':gsi1pk'] = `NGO#${city}`;
    expressionValues[':gsi1sk'] = `${tier}#${ngoId}`;
  }

  const updateExpression =
    `SET ${setClauses.join(', ')}` +
    (removeClauses.length > 0 ? ` REMOVE ${removeClauses.join(', ')}` : '');

  try {
    const updated = await updateRecord<NgoRecord>({
      Key: Keys.ngo(ngoId),
      UpdateExpression: updateExpression,
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeNames: {
        '#name': 'name',
        '#location': 'location',
      },
      ExpressionAttributeValues: expressionValues,
    });

    if (!updated) {
      throw new HttpError(404, `NGO ${ngoId} not found.`);
    }

    return jsonResponse(200, { ngo: stripDynamoKeys(updated) });
  } catch (error) {
    if (isConditionalCheckFailed(error)) {
      throw new HttpError(404, `NGO ${ngoId} not found.`);
    }
    throw error;
  }
}

async function handleDeleteNgo(ngoIdParam: string | undefined) {
  const ngoId = requirePathParam(ngoIdParam, 'ngoId');
  await deleteRecord(Keys.ngo(ngoId));
  return jsonResponse(200, { deleted: true, ngoId });
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    switch (event.routeKey) {
      case 'POST /ngos':
        return await handleCreateNgo(event.body);
      case 'GET /ngos':
        return await handleListNgos(event.queryStringParameters);
      case 'GET /ngos/{ngoId}':
        return await handleGetNgo(event.pathParameters?.ngoId);
      case 'PUT /ngos/{ngoId}':
        return await handleUpdateNgo(event.pathParameters?.ngoId, event.body);
      case 'DELETE /ngos/{ngoId}':
        return await handleDeleteNgo(event.pathParameters?.ngoId);
      default:
        throw new HttpError(404, `Unsupported route: ${event.routeKey}`);
    }
  } catch (error) {
    return handleHttpError(error);
  }
};
