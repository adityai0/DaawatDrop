import type { GeoPoint } from './types';

export interface DrivingRouteResult {
  coordinates: [number, number][];
  distanceKm: number;
  durationMin: number;
}

const OSRM_TIMEOUT_MS = 5000;

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: {
      type?: string;
      coordinates?: unknown;
    };
  }>;
}

/**
 * Fetches the shortest driving route between two points from the public OSRM API.
 * Returns null on timeout, network failure, or invalid response so callers can fall back cleanly.
 */
export async function fetchDrivingRoute(
  from: GeoPoint,
  to: GeoPoint,
  externalSignal?: AbortSignal,
): Promise<DrivingRouteResult | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      return null;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as OsrmRouteResponse;
    const primaryRoute = payload.routes?.[0];
    const rawCoords = primaryRoute?.geometry?.coordinates;

    if (
      !primaryRoute ||
      !Array.isArray(rawCoords) ||
      rawCoords.length < 2 ||
      typeof primaryRoute.distance !== 'number' ||
      typeof primaryRoute.duration !== 'number'
    ) {
      return null;
    }

    const coordinates: [number, number][] = [];
    for (const pair of rawCoords) {
      if (
        Array.isArray(pair) &&
        pair.length >= 2 &&
        typeof pair[0] === 'number' &&
        typeof pair[1] === 'number' &&
        Number.isFinite(pair[0]) &&
        Number.isFinite(pair[1])
      ) {
        // OSRM GeoJSON uses [lng, lat]; Leaflet expects [lat, lng]
        coordinates.push([pair[1], pair[0]]);
      }
    }

    if (coordinates.length < 2) return null;

    return {
      coordinates,
      distanceKm: Number((primaryRoute.distance / 1000).toFixed(1)),
      durationMin: Math.max(1, Math.round(primaryRoute.duration / 60)),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
