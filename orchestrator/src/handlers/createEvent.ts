/**
 * POST /events handler: registers a winter wedding event and expected guest headcount in DaawatDrop.
 */

import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { putRecord } from '../lib/dynamo.js';
import type { Event } from '../types/models.js';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const payload = (event.body ? JSON.parse(event.body) : {}) as Partial<Event>;
  const now = new Date().toISOString();
  const eventId = payload.eventId ?? `evt-${Date.now()}`;

  // TODO: Validate request body (name, venue, city, eventDate, expectedHeadcount) and generate a UUID
  const newEvent: Event = {
    eventId,
    name: payload.name ?? 'Winter Wedding Reception',
    venue: payload.venue ?? 'TBD Venue',
    city: payload.city ?? 'Delhi',
    eventDate: payload.eventDate ?? now,
    expectedHeadcount: payload.expectedHeadcount ?? 0,
    createdAt: now,
    updatedAt: now,
  };

  // TODO: Persist the event item with ConditionExpression: attribute_not_exists(PK)
  await putRecord({
    PK: `EVENT#${eventId}`,
    SK: 'METADATA',
    ...newEvent,
  });

  return {
    statusCode: 201,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: 'Event created (stub)',
      event: newEvent,
    }),
  };
};
