/**
 * Shared HTTP API Gateway v2 JSON response, body parsing, validation, and error utilities.
 */

import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { GeoPoint } from '../types/models.js';

const CORS_HEADERS: Record<string, string> = {
  'content-type': 'application/json',
  'access-control-allow-origin': process.env.CORS_ORIGIN ?? '*',
  'access-control-allow-headers': 'Content-Type,Authorization',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
};

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

export function parseJsonBody<T extends Record<string, unknown>>(rawBody: string | undefined): T {
  if (!rawBody || !rawBody.trim()) {
    return {} as T;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new HttpError(400, 'Invalid JSON request body.');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }

  return parsed as T;
}

export function requirePathParam(value: string | undefined, name: string): string {
  if (!value || !value.trim()) {
    throw new HttpError(400, `Missing ${name} path parameter.`);
  }
  return value.trim();
}

export function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${field} must be a non-empty string.`);
  }
  return value.trim();
}

export function parseGeoPoint(value: unknown): GeoPoint {
  if (typeof value !== 'object' || value === null) {
    throw new HttpError(400, 'location must be an object with numeric lat and lng.');
  }
  const { lat, lng } = value as Record<string, unknown>;
  if (
    typeof lat !== 'number' ||
    !Number.isFinite(lat) ||
    typeof lng !== 'number' ||
    !Number.isFinite(lng)
  ) {
    throw new HttpError(400, 'location.lat and location.lng must be finite numbers.');
  }
  return { lat, lng };
}

export function handleHttpError(error: unknown): APIGatewayProxyStructuredResultV2 {
  if (error instanceof HttpError) {
    return jsonResponse(error.statusCode, {
      error: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    });
  }

  console.error('[http] Unhandled handler error', error);
  return jsonResponse(500, {
    error: 'Internal server error.',
  });
}
