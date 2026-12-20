/**
 * Shared HTTP API Gateway v2 JSON response, body parsing, validation, and error utilities.
 */

import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { GeoPoint } from '../types/models.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CORS_HEADERS: Record<string, string> = {
  'content-type': 'application/json',
  ...(process.env.CORS_ORIGIN ? { 'access-control-allow-origin': process.env.CORS_ORIGIN } : {}),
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
  const trimmed = value.trim();
  if (trimmed.length > 120) {
    throw new HttpError(400, `${name} path parameter is too long.`);
  }
  return trimmed;
}

export function requireNonEmptyString(
  value: unknown,
  field: string,
  maxLength = 240,
): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${field} must be a non-empty string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field} must be at most ${maxLength} characters.`);
  }
  return trimmed;
}

export function parseEmailAddress(value: unknown, field = 'contactEmail'): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, `${field} must be a valid email address.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    throw new HttpError(400, `${field} must be a valid email address.`);
  }
  return trimmed;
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
  if (lat < -90 || lat > 90) {
    throw new HttpError(400, 'location.lat must be between -90 and 90.');
  }
  if (lng < -180 || lng > 180) {
    throw new HttpError(400, 'location.lng must be between -180 and 180.');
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
