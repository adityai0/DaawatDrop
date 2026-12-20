import type { GeoPoint } from './types';

const EARTH_RADIUS_KM = 6371;

export function isValidGeoPoint(point?: GeoPoint | null): point is GeoPoint {
  return Boolean(
    point &&
      typeof point.lat === 'number' &&
      typeof point.lng === 'number' &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng),
  );
}

/**
 * Computes straight-line distance in kilometers between two coordinates using Haversine.
 */
export function calculateDistanceKm(from: GeoPoint, to: GeoPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const a =
    sinHalfLat * sinHalfLat +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * sinHalfLng * sinHalfLng;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

export function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return '';
  if (distanceKm < 0.1) return '< 0.1 km';
  return `~${distanceKm.toFixed(1)} km`;
}

export function buildGoogleMapsDirectionsUrl(
  destination: GeoPoint,
  origin?: GeoPoint | null,
): string {
  if (isValidGeoPoint(origin)) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=driving`;
}
