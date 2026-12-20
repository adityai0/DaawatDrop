/**
 * Consolidated HTTP API Gateway v2 handler for DaawatDrop wedding event CRUD and live headcount updates.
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
  parseGeoPoint,
  parseJsonBody,
  requireNonEmptyString,
  requirePathParam,
} from '../lib/http.js';
import { calculateSuggestedSurplus } from '../lib/portionMath.js';
import type { Event, PlannedFoodItem, SurplusBatch } from '../types/models.js';

type EventRecord = Event & DynamoRecordKey & Required<DynamoGsiKey> & Record<string, unknown>;
type SurplusBatchRecord = SurplusBatch & DynamoRecordKey & DynamoGsiKey & Record<string, unknown>;

const MAX_PLANNED_ITEMS = 50;
const MAX_HEADCOUNT = 100000;
const MAX_PREPARED_KG = 50000;

function parsePlannedItems(value: unknown): PlannedFoodItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new HttpError(400, 'plannedItems must be a non-empty array.');
  }
  if (value.length > MAX_PLANNED_ITEMS) {
    throw new HttpError(400, `plannedItems must contain at most ${MAX_PLANNED_ITEMS} items.`);
  }

  return value.map((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      throw new HttpError(400, `plannedItems[${idx}] must be an object.`);
    }
    const { name, preparedKg, isVeg } = item as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
      throw new HttpError(
        400,
        `plannedItems[${idx}].name must be a non-empty string (max 120 chars).`,
      );
    }
    if (
      typeof preparedKg !== 'number' ||
      !Number.isFinite(preparedKg) ||
      preparedKg < 0 ||
      preparedKg > MAX_PREPARED_KG
    ) {
      throw new HttpError(
        400,
        `plannedItems[${idx}].preparedKg must be between 0 and ${MAX_PREPARED_KG}.`,
      );
    }
    if (typeof isVeg !== 'boolean') {
      throw new HttpError(400, `plannedItems[${idx}].isVeg must be a boolean.`);
    }
    return { name: name.trim(), preparedKg, isVeg };
  });
}

function parseOptionalHeadcount(value: unknown, field: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_HEADCOUNT) {
    throw new HttpError(400, `${field} must be between 0 and ${MAX_HEADCOUNT}.`);
  }
  return value;
}

function parseOptionalTempC(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < -40 || value > 60) {
    throw new HttpError(400, 'tempC must be between -40 and 60.');
  }
  return value;
}

async function handleCreateEvent(rawBody: string | undefined) {
  const body = parseJsonBody<Record<string, unknown>>(rawBody);
  const name = requireNonEmptyString(body.name, 'name', 160);
  const venue = requireNonEmptyString(body.venue, 'venue', 200);
  const city = requireNonEmptyString(body.city, 'city', 100);
  const location = parseGeoPoint(body.location);

  if (
    typeof body.expectedHeadcount !== 'number' ||
    !Number.isFinite(body.expectedHeadcount) ||
    body.expectedHeadcount <= 0 ||
    body.expectedHeadcount > MAX_HEADCOUNT
  ) {
    throw new HttpError(400, `expectedHeadcount must be between 1 and ${MAX_HEADCOUNT}.`);
  }

  const actualHeadcount = parseOptionalHeadcount(body.actualHeadcount, 'actualHeadcount');
  const tempC = parseOptionalTempC(body.tempC);
  const plannedItems = parsePlannedItems(body.plannedItems);

  const eventId = randomUUID();
  const now = new Date().toISOString();

  const newEvent: Event = {
    eventId,
    name,
    venue,
    city,
    location,
    expectedHeadcount: body.expectedHeadcount,
    ...(actualHeadcount !== undefined ? { actualHeadcount } : {}),
    ...(tempC !== undefined ? { tempC } : {}),
    plannedItems,
    createdAt: now,
    updatedAt: now,
  };

  const record: EventRecord = {
    ...Keys.event(eventId),
    GSI1PK: 'EVENT#ALL',
    GSI1SK: now,
    ...newEvent,
  };

  await putRecord(record, 'attribute_not_exists(PK)');

  const suggestedSurplus = calculateSuggestedSurplus(
    newEvent.expectedHeadcount,
    newEvent.actualHeadcount,
    newEvent.plannedItems,
    newEvent.tempC,
  );

  return jsonResponse(201, {
    event: newEvent,
    suggestedSurplus,
  });
}

async function handleListEvents() {
  const records = await queryByGsi<EventRecord>('EVENT#ALL');
  const events = records.map((record) => stripDynamoKeys(record));
  return jsonResponse(200, { events, count: events.length });
}

async function handleGetEvent(eventIdParam: string | undefined) {
  const eventId = requirePathParam(eventIdParam, 'eventId');
  const record = await getRecord<EventRecord>(Keys.event(eventId));
  if (!record) {
    throw new HttpError(404, `Event ${eventId} not found.`);
  }

  const cleanEvent = stripDynamoKeys(record);
  const suggestedSurplus = calculateSuggestedSurplus(
    record.expectedHeadcount,
    record.actualHeadcount,
    record.plannedItems,
    record.tempC,
  );

  let activeBatch: ReturnType<typeof stripDynamoKeys<SurplusBatchRecord>> | null = null;
  if (typeof record.activeBatchId === 'string' && record.activeBatchId.trim()) {
    const batchRecord = await getRecord<SurplusBatchRecord>(
      Keys.batch(record.activeBatchId.trim()),
    );
    if (batchRecord) {
      activeBatch = stripDynamoKeys(batchRecord);
    }
  }

  return jsonResponse(200, { event: cleanEvent, suggestedSurplus, activeBatch });
}

async function handleUpdateEvent(eventIdParam: string | undefined, rawBody: string | undefined) {
  const eventId = requirePathParam(eventIdParam, 'eventId');
  const body = parseJsonBody<Record<string, unknown>>(rawBody);

  const existing = await getRecord<EventRecord>(Keys.event(eventId));
  if (!existing) {
    throw new HttpError(404, `Event ${eventId} not found.`);
  }

  const name =
    body.name !== undefined ? requireNonEmptyString(body.name, 'name', 160) : existing.name;
  const venue =
    body.venue !== undefined ? requireNonEmptyString(body.venue, 'venue', 200) : existing.venue;
  const city =
    body.city !== undefined ? requireNonEmptyString(body.city, 'city', 100) : existing.city;
  const location = body.location !== undefined ? parseGeoPoint(body.location) : existing.location;

  let expectedHeadcount = existing.expectedHeadcount;
  if (body.expectedHeadcount !== undefined) {
    if (
      typeof body.expectedHeadcount !== 'number' ||
      !Number.isFinite(body.expectedHeadcount) ||
      body.expectedHeadcount <= 0 ||
      body.expectedHeadcount > MAX_HEADCOUNT
    ) {
      throw new HttpError(400, `expectedHeadcount must be between 1 and ${MAX_HEADCOUNT}.`);
    }
    expectedHeadcount = body.expectedHeadcount;
  }

  const actualHeadcount =
    body.actualHeadcount !== undefined
      ? parseOptionalHeadcount(body.actualHeadcount, 'actualHeadcount')
      : existing.actualHeadcount;
  const tempC = body.tempC !== undefined ? parseOptionalTempC(body.tempC) : existing.tempC;
  const plannedItems =
    body.plannedItems !== undefined ? parsePlannedItems(body.plannedItems) : existing.plannedItems;
  const updatedAt = new Date().toISOString();

  const setClauses = [
    '#name = :name',
    'venue = :venue',
    'city = :city',
    '#location = :location',
    'expectedHeadcount = :expectedHeadcount',
    'plannedItems = :plannedItems',
    'updatedAt = :updatedAt',
  ];
  const expressionValues: Record<string, unknown> = {
    ':name': name,
    ':venue': venue,
    ':city': city,
    ':location': location,
    ':expectedHeadcount': expectedHeadcount,
    ':plannedItems': plannedItems,
    ':updatedAt': updatedAt,
  };

  if (actualHeadcount !== undefined) {
    setClauses.push('actualHeadcount = :actualHeadcount');
    expressionValues[':actualHeadcount'] = actualHeadcount;
  }
  if (tempC !== undefined) {
    setClauses.push('tempC = :tempC');
    expressionValues[':tempC'] = tempC;
  }

  try {
    const updated = await updateRecord<EventRecord>({
      Key: Keys.event(eventId),
      UpdateExpression: `SET ${setClauses.join(', ')}`,
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeNames: {
        '#name': 'name',
        '#location': 'location',
      },
      ExpressionAttributeValues: expressionValues,
    });

    if (!updated) {
      throw new HttpError(404, `Event ${eventId} not found.`);
    }

    const suggestedSurplus = calculateSuggestedSurplus(
      updated.expectedHeadcount,
      updated.actualHeadcount,
      updated.plannedItems,
      updated.tempC,
    );

    return jsonResponse(200, {
      event: stripDynamoKeys(updated),
      suggestedSurplus,
    });
  } catch (error) {
    if (isConditionalCheckFailed(error)) {
      throw new HttpError(404, `Event ${eventId} not found.`);
    }
    throw error;
  }
}

async function handlePatchHeadcount(eventIdParam: string | undefined, rawBody: string | undefined) {
  const eventId = requirePathParam(eventIdParam, 'eventId');
  const body = parseJsonBody<Record<string, unknown>>(rawBody);

  const actualHeadcount = parseOptionalHeadcount(body.actualHeadcount, 'actualHeadcount');
  if (actualHeadcount === undefined) {
    throw new HttpError(400, 'actualHeadcount is required and must be a non-negative number.');
  }
  const tempC = parseOptionalTempC(body.tempC);

  const existing = await getRecord<EventRecord>(Keys.event(eventId));
  if (!existing) {
    throw new HttpError(404, `Event ${eventId} not found.`);
  }

  const nextTempC = tempC ?? existing.tempC;
  const suggestedSurplus = calculateSuggestedSurplus(
    existing.expectedHeadcount,
    actualHeadcount,
    existing.plannedItems,
    nextTempC,
  );

  const updatedAt = new Date().toISOString();
  const setClauses = ['actualHeadcount = :actualHeadcount', 'updatedAt = :updatedAt'];
  const expressionValues: Record<string, unknown> = {
    ':actualHeadcount': actualHeadcount,
    ':updatedAt': updatedAt,
  };

  if (tempC !== undefined) {
    setClauses.push('tempC = :tempC');
    expressionValues[':tempC'] = tempC;
  }

  try {
    const updated = await updateRecord<EventRecord>({
      Key: Keys.event(eventId),
      UpdateExpression: `SET ${setClauses.join(', ')}`,
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeValues: expressionValues,
    });

    if (!updated) {
      throw new HttpError(404, `Event ${eventId} not found.`);
    }

    return jsonResponse(200, {
      event: stripDynamoKeys(updated),
      suggestedSurplus,
    });
  } catch (error) {
    if (isConditionalCheckFailed(error)) {
      throw new HttpError(404, `Event ${eventId} not found.`);
    }
    throw error;
  }
}

async function handleDeleteEvent(eventIdParam: string | undefined) {
  const eventId = requirePathParam(eventIdParam, 'eventId');
  await deleteRecord(Keys.event(eventId));
  return jsonResponse(200, { deleted: true, eventId });
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    switch (event.routeKey) {
      case 'POST /events':
        return await handleCreateEvent(event.body);
      case 'GET /events':
        return await handleListEvents();
      case 'GET /events/{eventId}':
        return await handleGetEvent(event.pathParameters?.eventId);
      case 'PUT /events/{eventId}':
        return await handleUpdateEvent(event.pathParameters?.eventId, event.body);
      case 'PATCH /events/{eventId}/headcount':
        return await handlePatchHeadcount(event.pathParameters?.eventId, event.body);
      case 'DELETE /events/{eventId}':
        return await handleDeleteEvent(event.pathParameters?.eventId);
      default:
        throw new HttpError(404, `Unsupported route: ${event.routeKey}`);
    }
  } catch (error) {
    return handleHttpError(error);
  }
};
