'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Crosshair, MapPin } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatEmptyState } from '@/components/flat-states';
import { calculateDistanceKm, formatDistanceKm, isValidGeoPoint } from '@/lib/geo';
import { fetchDrivingRoute, type DrivingRouteResult } from '@/lib/routing';
import type { Event, GeoPoint, NGO, SurplusBatch, SurplusBatchStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

export type MapFilter = 'ALL' | 'AVAILABLE' | 'ESCALATED' | 'NGOS';

export interface ResolvedMapRoute {
  distanceKm: number;
  durationMin: number | null;
  isRoadRoute: boolean;
}

export interface RescueMapProps {
  events?: Event[];
  batches?: SurplusBatch[];
  ngos?: NGO[];
  loading?: boolean;
  center?: GeoPoint;
  zoom?: number;
  fitToPins?: boolean;
  focusedBatch?: SurplusBatch | null;
  focusedNgo?: NGO | null;
  focusedEventName?: string;
  originLocation?: GeoPoint | null;
  originLabel?: string;
  isCustomOrigin?: boolean;
  recenterTrigger?: number;
  pinningActive?: boolean;
  onLocationChange?: (point: GeoPoint) => void;
  onRouteResolved?: (route: ResolvedMapRoute | null) => void;
  showControls?: boolean;
  showLegend?: boolean;
  className?: string;
}

const DEFAULT_JABALPUR_CENTER: GeoPoint = { lat: 23.1686, lng: 79.9339 };
const CARTO_API_KEY = (process.env.NEXT_PUBLIC_CARTO_API_KEY ?? '').trim();

const FONT_MONO = 'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace';
const FONT_SANS = 'var(--font-inter), ui-sans-serif, system-ui, -apple-system, sans-serif';

const BATCH_STATUS_META: Record<
  SurplusBatchStatus,
  { color: string; pillBg: string; label: string; pulse: boolean; showKgPill: boolean }
> = {
  AVAILABLE: {
    color: '#16A34A',
    pillBg: '#F0FDF4',
    label: 'AVAILABLE',
    pulse: true,
    showKgPill: true,
  },
  ESCALATED: {
    color: '#D97706',
    pillBg: '#FFFBEB',
    label: 'ESCALATED',
    pulse: true,
    showKgPill: true,
  },
  CLAIMED: {
    color: '#0F172A',
    pillBg: '#F8FAFC',
    label: 'CLAIMED',
    pulse: false,
    showKgPill: false,
  },
  DELIVERED: {
    color: '#15803D',
    pillBg: '#F0FDF4',
    label: 'DELIVERED',
    pulse: false,
    showKgPill: false,
  },
  EXPIRED: {
    color: '#64748B',
    pillBg: '#F8FAFC',
    label: 'EXPIRED',
    pulse: false,
    showKgPill: false,
  },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDeadlineLabel(pickupWindowEnd: string): string {
  const endMs = Date.parse(pickupWindowEnd);
  if (!Number.isFinite(endMs)) return '';
  const diffMin = Math.round((endMs - Date.now()) / 60000);
  if (diffMin <= 0) return 'Expired';
  if (diffMin < 60) return `${diffMin}m left`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hrs}h ${mins}m left` : `${hrs}h left`;
}

function createEventIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -11],
    html: `
      <div style="width:20px;height:20px;display:flex;align-items:center;justify-content:center;" title="${escapeHtml(label)}">
        <span style="width:13px;height:13px;border-radius:3px;background:#0F172A;border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(15,23,42,0.35);display:block;"></span>
      </div>
    `,
  });
}

function createBatchIcon(batch: SurplusBatch): L.DivIcon {
  const meta = BATCH_STATUS_META[batch.status];
  const pulseRing = meta.pulse
    ? `<span style="position:absolute;inset:-5px;border-radius:9999px;background:${meta.color};opacity:0.32;animation:daawat-ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
    : '';
  const kgLabel = meta.showKgPill
    ? `<span style="margin-left:6px;padding:2.5px 6px;border-radius:4px;background:#FFFFFF;border:1px solid ${meta.color};box-shadow:0 1px 3px rgba(15,23,42,0.14);color:${meta.color};font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.02em;line-height:1.1;white-space:nowrap;">${escapeHtml(String(batch.totalKg))} kg</span>`
    : '';

  return L.divIcon({
    className: '',
    iconSize: [meta.showKgPill ? 82 : 22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
    html: `
      <div style="display:flex;align-items:center;height:22px;white-space:nowrap;" title="${escapeHtml(batch.venue)}">
        <span style="position:relative;width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-left:4px;">
          ${pulseRing}
          <span style="position:relative;width:13px;height:13px;border-radius:9999px;background:${meta.color};border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(15,23,42,0.32);display:block;"></span>
        </span>
        ${kgLabel}
      </div>
    `,
  });
}

function createNgoIcon(tier: NGO['tier'], name: string): L.DivIcon {
  const isPrimary = tier === 'PRIMARY';
  const color = isPrimary ? '#2563EB' : '#64748B';
  const dot = isPrimary
    ? `<span style="width:4px;height:4px;border-radius:9999px;background:#FFFFFF;display:block;"></span>`
    : '';

  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11],
    html: `
      <div style="width:22px;height:22px;display:flex;align-items:center;justify-content:center;" title="${escapeHtml(name)}">
        <span style="width:15px;height:15px;border-radius:4px;background:${color};border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(15,23,42,0.3);display:flex;align-items:center;justify-content:center;">${dot}</span>
      </div>
    `,
  });
}

function createCustomOriginIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [70, 24],
    iconAnchor: [11, 12],
    popupAnchor: [0, -12],
    html: `
      <div style="display:flex;align-items:center;height:24px;white-space:nowrap;cursor:grab;" title="${escapeHtml(label)}">
        <span style="position:relative;width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-left:4px;">
          <span style="position:absolute;inset:-5px;border-radius:9999px;background:#2563EB;opacity:0.28;animation:daawat-ping 2s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="position:relative;width:13px;height:13px;border-radius:9999px;background:#2563EB;border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(15,23,42,0.35);display:block;"></span>
        </span>
        <span style="margin-left:6px;padding:2px 6px;border-radius:4px;background:#FFFFFF;border:1px solid #2563EB;box-shadow:0 1px 3px rgba(15,23,42,0.14);color:#2563EB;font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.06em;line-height:1.1;white-space:nowrap;">YOU</span>
      </div>
    `,
  });
}

function buildBatchPopupHtml(batch: SurplusBatch, eventName?: string): string {
  const meta = BATCH_STATUS_META[batch.status];
  const deadline = formatDeadlineLabel(batch.pickupWindowEnd);
  const topDishes = batch.items.slice(0, 3);
  const extraCount = Math.max(0, batch.items.length - topDishes.length);
  const dishSummary =
    topDishes.length > 0
      ? `${topDishes.map((d) => `${escapeHtml(d.name)} (${escapeHtml(String(d.surplusKg))} kg)`).join(', ')}${extraCount > 0 ? ` +${extraCount} more` : ''}`
      : 'Mixed surplus';

  const heading = eventName?.trim() || batch.venue;
  const subline = eventName?.trim()
    ? `${escapeHtml(batch.venue)}, ${escapeHtml(batch.city)}`
    : escapeHtml(batch.city);

  return `<div style="min-width:236px;font-family:${FONT_SANS};color:#0A0A0A;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:8px;border-bottom:1px solid #E5E5E5;">
      <span style="display:inline-flex;align-items:center;gap:5px;padding:2.5px 7px;border-radius:4px;background:${meta.pillBg};border:1px solid ${meta.color}40;font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.08em;color:${meta.color};">
        <span style="width:6px;height:6px;border-radius:9999px;background:${meta.color};display:inline-block;"></span>
        ${meta.label}
      </span>
      ${deadline ? `<span style="font-family:${FONT_MONO};font-size:10px;font-weight:500;color:#525252;white-space:nowrap;">${escapeHtml(deadline)}</span>` : ''}
    </div>
    <div style="margin-top:9px;font-size:14px;font-weight:600;line-height:1.3;letter-spacing:0.005em;color:#0A0A0A;">${escapeHtml(heading)}</div>
    <div style="margin-top:2px;font-size:12px;color:#525252;">${subline}</div>
    <div style="margin-top:8px;font-family:${FONT_MONO};font-size:11.5px;font-weight:700;color:${meta.color};">
      ${escapeHtml(String(batch.totalKg))} kg <span style="color:#737373;font-weight:400;">&middot;</span> <span style="color:#0A0A0A;">~${escapeHtml(String(batch.estimatedServings))} meals</span>
    </div>
    <div style="margin-top:5px;font-size:11.5px;line-height:1.45;color:#525252;">${dishSummary}</div>
    <div style="margin-top:11px;">
      <a href="/claim/${encodeURIComponent(batch.batchId)}" style="display:inline-block;padding:7px 12px;border-radius:4px;background:#2563EB;border:1px solid #1D4ED8;color:#FFFFFF;font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.04em;line-height:1.2;text-decoration:none;">View / Claim &rarr;</a>
    </div>
  </div>`;
}

function buildEventPopupHtml(evt: Event): string {
  const topDishes = (evt.plannedItems ?? []).slice(0, 3);
  const dishSummary =
    topDishes.length > 0
      ? topDishes
          .map((d) => `${escapeHtml(d.name)} (${escapeHtml(String(d.preparedKg))} kg)`)
          .join(', ')
      : '';

  return `<div style="min-width:224px;font-family:${FONT_SANS};color:#0A0A0A;">
    <div style="display:flex;align-items:center;gap:6px;padding-bottom:8px;border-bottom:1px solid #E5E5E5;">
      <span style="display:inline-flex;align-items:center;gap:5px;padding:2.5px 7px;border-radius:4px;background:#F8FAFC;border:1px solid #CBD5E1;font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.08em;color:#0F172A;">
        <span style="width:6px;height:6px;border-radius:2px;background:#0F172A;display:inline-block;"></span>
        EVENT VENUE
      </span>
    </div>
    <div style="margin-top:9px;font-size:14px;font-weight:600;line-height:1.3;letter-spacing:0.005em;color:#0A0A0A;">${escapeHtml(evt.name)}</div>
    <div style="margin-top:2px;font-size:12px;color:#525252;">${escapeHtml(evt.venue)}, ${escapeHtml(evt.city)}</div>
    <div style="margin-top:8px;font-family:${FONT_MONO};font-size:11px;font-weight:600;color:#0A0A0A;">
      Guests: ${escapeHtml(String(evt.actualHeadcount ?? evt.expectedHeadcount))}/${escapeHtml(String(evt.expectedHeadcount))}
    </div>
    ${dishSummary ? `<div style="margin-top:4px;font-size:11.5px;line-height:1.45;color:#525252;">${dishSummary}</div>` : ''}
    <div style="margin-top:11px;">
      <a href="/host/${encodeURIComponent(evt.eventId)}" style="display:inline-block;padding:7px 12px;border-radius:4px;background:#2563EB;border:1px solid #1D4ED8;color:#FFFFFF;font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.04em;line-height:1.2;text-decoration:none;">Manage event &rarr;</a>
    </div>
  </div>`;
}

function buildNgoPopupHtml(ngo: NGO, referencePoint?: GeoPoint | null, isFocused = false): string {
  const distanceLabel =
    referencePoint && isValidGeoPoint(ngo.location) && isValidGeoPoint(referencePoint)
      ? formatDistanceKm(calculateDistanceKm(referencePoint, ngo.location))
      : '';

  const isPrimary = ngo.tier === 'PRIMARY';
  const badgeColor = isPrimary ? '#2563EB' : '#475569';
  const badgeBg = isPrimary ? '#EFF6FF' : '#F8FAFC';

  return `<div style="min-width:214px;font-family:${FONT_SANS};color:#0A0A0A;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;border-bottom:1px solid #E5E5E5;">
      <span style="display:inline-flex;align-items:center;gap:5px;padding:2.5px 7px;border-radius:4px;background:${badgeBg};border:1px solid ${badgeColor}40;font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.08em;color:${badgeColor};">
        ${escapeHtml(ngo.tier)} NGO
      </span>
      ${isFocused ? `<span style="font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.06em;color:#16A34A;">SELECTED</span>` : ''}
    </div>
    <div style="margin-top:9px;font-size:14px;font-weight:600;line-height:1.3;letter-spacing:0.005em;color:#0A0A0A;">${escapeHtml(ngo.name)}</div>
    <div style="margin-top:2px;font-size:12px;color:#525252;">${escapeHtml(ngo.city)} &middot; ${escapeHtml(ngo.contactPhone)}</div>
    ${
      distanceLabel
        ? `<div style="margin-top:8px;padding-top:7px;border-top:1px solid #E5E5E5;font-family:${FONT_MONO};font-size:11px;font-weight:600;color:#0F172A;">${escapeHtml(distanceLabel)} from venue</div>`
        : ''
    }
  </div>`;
}

export default function RescueMap({
  events = [],
  batches = [],
  ngos = [],
  loading = false,
  center = DEFAULT_JABALPUR_CENTER,
  zoom = 13,
  fitToPins = false,
  focusedBatch = null,
  focusedNgo = null,
  focusedEventName,
  originLocation = null,
  originLabel,
  isCustomOrigin = false,
  recenterTrigger = 0,
  pinningActive = false,
  onLocationChange,
  onRouteResolved,
  showControls,
  showLegend = true,
  className = 'h-[460px] w-full',
}: RescueMapProps) {
  const isFocusedMode = Boolean(focusedBatch);
  const renderFilterBar = showControls ?? !isFocusedMode;

  const [activeFilter, setActiveFilter] = useState<MapFilter>('ALL');
  const [routeState, setRouteState] = useState<{
    key: string;
    result: DrivingRouteResult | null;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const resetViewRef = useRef<() => void>(() => {});
  const lastFitKeyRef = useRef<string | null>(null);
  const lastRouteFitKeyRef = useRef<string | null>(null);
  const lastRecenterTriggerRef = useRef<number>(recenterTrigger);
  const userInteractedRef = useRef<boolean>(false);
  const programmaticMoveRef = useRef<boolean>(false);
  const pinningActiveRef = useRef<boolean>(pinningActive);
  const onLocationChangeRef = useRef<((point: GeoPoint) => void) | undefined>(onLocationChange);

  useEffect(() => {
    pinningActiveRef.current = pinningActive;
  }, [pinningActive]);

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const effectiveOriginLat = isValidGeoPoint(originLocation)
    ? originLocation.lat
    : isValidGeoPoint(focusedNgo?.location)
      ? focusedNgo.location.lat
      : null;
  const effectiveOriginLng = isValidGeoPoint(originLocation)
    ? originLocation.lng
    : isValidGeoPoint(focusedNgo?.location)
      ? focusedNgo.location.lng
      : null;
  const focusedNgoLat = isValidGeoPoint(focusedNgo?.location) ? focusedNgo.location.lat : null;
  const focusedNgoLng = isValidGeoPoint(focusedNgo?.location) ? focusedNgo.location.lng : null;
  const focusedVenueLat = isValidGeoPoint(focusedBatch?.location)
    ? focusedBatch.location.lat
    : null;
  const focusedVenueLng = isValidGeoPoint(focusedBatch?.location)
    ? focusedBatch.location.lng
    : null;

  const routeKey =
    isFocusedMode &&
    effectiveOriginLat !== null &&
    effectiveOriginLng !== null &&
    focusedVenueLat !== null &&
    focusedVenueLng !== null
      ? `${effectiveOriginLat.toFixed(5)},${effectiveOriginLng.toFixed(5)}->${focusedVenueLat.toFixed(5)},${focusedVenueLng.toFixed(5)}`
      : '';

  const fitKey = isFocusedMode
    ? `focused|${focusedBatch?.batchId ?? ''}|${focusedVenueLat?.toFixed(4) ?? ''},${focusedVenueLng?.toFixed(4) ?? ''}|${isCustomOrigin ? 'custom' : (focusedNgo?.ngoId ?? '')}|${effectiveOriginLat?.toFixed(4) ?? ''},${effectiveOriginLng?.toFixed(4) ?? ''}`
    : `overview|${activeFilter}|${center.lat.toFixed(4)},${center.lng.toFixed(4)}|${zoom}|${fitToPins}|${events.length}|${batches.length}|${ngos.length}`;

  // Only consume fetched OSRM geometry if it matches the currently active origin + venue pair
  const activeRoadRoute = routeKey && routeState?.key === routeKey ? routeState.result : null;

  const fallbackDistanceKm = useMemo(() => {
    if (
      effectiveOriginLat === null ||
      effectiveOriginLng === null ||
      focusedVenueLat === null ||
      focusedVenueLng === null
    ) {
      return null;
    }
    return calculateDistanceKm(
      { lat: effectiveOriginLat, lng: effectiveOriginLng },
      { lat: focusedVenueLat, lng: focusedVenueLng },
    );
  }, [effectiveOriginLat, effectiveOriginLng, focusedVenueLat, focusedVenueLng]);

  const resolvedRouteMeta = useMemo<ResolvedMapRoute | null>(() => {
    if (!routeKey) return null;
    if (activeRoadRoute) {
      return {
        distanceKm: activeRoadRoute.distanceKm,
        durationMin: activeRoadRoute.durationMin,
        isRoadRoute: true,
      };
    }
    if (fallbackDistanceKm !== null) {
      return {
        distanceKm: Number(fallbackDistanceKm.toFixed(1)),
        durationMin: null,
        isRoadRoute: false,
      };
    }
    return null;
  }, [routeKey, activeRoadRoute, fallbackDistanceKm]);

  const runProgrammaticMove = useCallback((map: L.Map, fn: () => void) => {
    programmaticMoveRef.current = true;
    const clear = () => {
      programmaticMoveRef.current = false;
    };
    map.once('moveend', clear);
    try {
      fn();
    } finally {
      window.setTimeout(clear, 50);
    }
  }, []);

  const eventNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const evt of events) {
      map.set(evt.eventId, evt.name);
    }
    return map;
  }, [events]);

  const counts = useMemo(() => {
    const available = batches.filter((b) => b.status === 'AVAILABLE').length;
    const escalated = batches.filter((b) => b.status === 'ESCALATED').length;
    return {
      all: events.length + batches.length + ngos.length,
      available,
      escalated,
      ngos: ngos.length,
    };
  }, [events.length, batches, ngos.length]);

  const hasAnyPins = isFocusedMode
    ? focusedVenueLat !== null || effectiveOriginLat !== null || focusedNgoLat !== null
    : counts.all > 0;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter = isValidGeoPoint(focusedBatch?.location) ? focusedBatch.location : center;

    const map = L.map(container, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom,
      dragging: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      touchZoom: true,
      zoomControl: true,
    });

    map.on('dragstart', () => {
      if (!programmaticMoveRef.current) {
        userInteractedRef.current = true;
      }
    });

    map.on('zoomstart', () => {
      if (!programmaticMoveRef.current) {
        userInteractedRef.current = true;
      }
    });

    map.on('click', (evt: L.LeafletMouseEvent) => {
      if (pinningActiveRef.current && onLocationChangeRef.current) {
        onLocationChangeRef.current({
          lat: evt.latlng.lat,
          lng: evt.latlng.lng,
        });
      }
    });

    if (CARTO_API_KEY) {
      L.tileLayer(
        `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_API_KEY)}`,
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          subdomains: 'abcd',
          maxZoom: 20,
        },
      ).addTo(map);
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        referrerPolicy: 'strict-origin-when-cross-origin',
        maxZoom: 19,
      }).addTo(map);
    }

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // Initialize map instance once; dynamic updates are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      !routeKey ||
      effectiveOriginLat === null ||
      effectiveOriginLng === null ||
      focusedVenueLat === null ||
      focusedVenueLng === null
    ) {
      return;
    }

    const controller = new AbortController();
    fetchDrivingRoute(
      { lat: effectiveOriginLat, lng: effectiveOriginLng },
      { lat: focusedVenueLat, lng: focusedVenueLng },
      controller.signal,
    ).then((result) => {
      if (controller.signal.aborted) return;
      setRouteState({ key: routeKey, result });
    });

    return () => {
      controller.abort();
    };
  }, [routeKey, effectiveOriginLat, effectiveOriginLng, focusedVenueLat, focusedVenueLng]);

  useEffect(() => {
    if (!onRouteResolved) return;
    onRouteResolved(resolvedRouteMeta);
  }, [onRouteResolved, resolvedRouteMeta]);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    if (isFocusedMode && focusedBatch) {
      const hasVenue = focusedVenueLat !== null && focusedVenueLng !== null;
      const hasOrigin = effectiveOriginLat !== null && effectiveOriginLng !== null;
      const hasNgo = focusedNgoLat !== null && focusedNgoLng !== null && Boolean(focusedNgo);

      if (hasVenue) {
        const venuePos: L.LatLngExpression = [focusedVenueLat, focusedVenueLng];
        boundsPoints.push(venuePos);
        L.marker(venuePos, { icon: createBatchIcon(focusedBatch) })
          .bindPopup(buildBatchPopupHtml(focusedBatch, focusedEventName), {
            className: 'daawat-popup',
            maxWidth: 290,
          })
          .addTo(layerGroup);
      }

      const ngoTooCloseToCustomOrigin =
        isCustomOrigin &&
        hasOrigin &&
        hasNgo &&
        calculateDistanceKm(
          { lat: effectiveOriginLat, lng: effectiveOriginLng },
          { lat: focusedNgoLat, lng: focusedNgoLng },
        ) < 0.05;

      if (hasNgo && focusedNgo && (!isCustomOrigin || !ngoTooCloseToCustomOrigin)) {
        const ngoPos: L.LatLngExpression = [focusedNgoLat, focusedNgoLng];
        boundsPoints.push(ngoPos);
        const ngoMarker = L.marker(ngoPos, {
          icon: createNgoIcon(focusedNgo.tier, focusedNgo.name),
          draggable: !isCustomOrigin && Boolean(onLocationChange),
        }).bindPopup(
          buildNgoPopupHtml(
            focusedNgo,
            hasVenue ? { lat: focusedVenueLat, lng: focusedVenueLng } : null,
            !isCustomOrigin,
          ),
          {
            className: 'daawat-popup',
            maxWidth: 270,
          },
        );

        if (!isCustomOrigin && onLocationChange) {
          ngoMarker.on('dragend', () => {
            const pos = ngoMarker.getLatLng();
            onLocationChangeRef.current?.({ lat: pos.lat, lng: pos.lng });
          });
        }
        ngoMarker.addTo(layerGroup);
      }

      if (isCustomOrigin && hasOrigin) {
        const customPos: L.LatLngExpression = [effectiveOriginLat, effectiveOriginLng];
        boundsPoints.push(customPos);
        const customMarker = L.marker(customPos, {
          icon: createCustomOriginIcon(originLabel ?? 'Your location'),
          draggable: Boolean(onLocationChange),
        }).bindPopup(
          `<div style="min-width:190px;font-family:${FONT_SANS};color:#0A0A0A;">
            <div style="font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.08em;color:#2563EB;">START LOCATION</div>
            <div style="margin-top:4px;font-size:13px;font-weight:600;">${escapeHtml(originLabel ?? 'Your location')}</div>
            <div style="margin-top:2px;font-size:11px;color:#525252;">Drag marker to fine-tune pickup route.</div>
          </div>`,
          { className: 'daawat-popup', maxWidth: 240 },
        );

        if (onLocationChange) {
          customMarker.on('dragend', () => {
            const pos = customMarker.getLatLng();
            onLocationChangeRef.current?.({ lat: pos.lat, lng: pos.lng });
          });
        }
        customMarker.addTo(layerGroup);
      }

      let routeBoundsPoints: L.LatLngExpression[] = boundsPoints;

      if (hasVenue && hasOrigin) {
        if (activeRoadRoute && activeRoadRoute.coordinates.length >= 2) {
          const roadLine = L.polyline(activeRoadRoute.coordinates, {
            color: '#2563EB',
            weight: 4,
            opacity: 0.9,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(layerGroup);
          routeBoundsPoints = [
            ...boundsPoints,
            ...roadLine.getLatLngs().map((ll) => ll as L.LatLngExpression),
          ];
        } else {
          L.polyline(
            [
              [focusedVenueLat, focusedVenueLng],
              [effectiveOriginLat, effectiveOriginLng],
            ],
            {
              color: '#2563EB',
              weight: 2.5,
              dashArray: '6 6',
              opacity: 0.85,
            },
          ).addTo(layerGroup);
        }
      }

      const applyFocusedView = () => {
        runProgrammaticMove(map, () => {
          if (routeBoundsPoints.length >= 2) {
            map.fitBounds(L.latLngBounds(routeBoundsPoints), { padding: [56, 56], maxZoom: 15 });
          } else if (hasOrigin && isCustomOrigin) {
            map.setView([effectiveOriginLat, effectiveOriginLng], Math.max(zoom, 14));
          } else if (hasVenue) {
            map.setView([focusedVenueLat, focusedVenueLng], Math.max(zoom, 14));
          } else {
            map.setView([center.lat, center.lng], zoom);
          }
        });
      };

      resetViewRef.current = applyFocusedView;

      // Explicit recenter trigger (e.g., after clicking "Use my location")
      if (recenterTrigger !== lastRecenterTriggerRef.current) {
        lastRecenterTriggerRef.current = recenterTrigger;
        userInteractedRef.current = false;
        lastFitKeyRef.current = fitKey;
        lastRouteFitKeyRef.current = activeRoadRoute ? routeKey : null;
        applyFocusedView();
        return;
      }

      const shouldFitForNewTarget = lastFitKeyRef.current !== fitKey;
      const shouldFitForNewRoad =
        Boolean(activeRoadRoute) && lastRouteFitKeyRef.current !== routeKey;

      if (!userInteractedRef.current && (shouldFitForNewTarget || shouldFitForNewRoad)) {
        lastFitKeyRef.current = fitKey;
        if (activeRoadRoute) {
          lastRouteFitKeyRef.current = routeKey;
        }
        applyFocusedView();
      }
      return;
    }

    const showEvents = activeFilter === 'ALL';
    const showNgos = activeFilter === 'ALL' || activeFilter === 'NGOS';
    const visibleBatches =
      activeFilter === 'AVAILABLE'
        ? batches.filter((b) => b.status === 'AVAILABLE')
        : activeFilter === 'ESCALATED'
          ? batches.filter((b) => b.status === 'ESCALATED')
          : activeFilter === 'ALL'
            ? batches
            : [];

    const activeReferencePoint: GeoPoint | null =
      batches.find(
        (b) =>
          (b.status === 'AVAILABLE' || b.status === 'ESCALATED') && isValidGeoPoint(b.location),
      )?.location ??
      events.find((e) => isValidGeoPoint(e.location))?.location ??
      null;

    if (showEvents) {
      for (const evt of events) {
        if (!isValidGeoPoint(evt.location)) continue;
        const pos: L.LatLngExpression = [evt.location.lat, evt.location.lng];
        boundsPoints.push(pos);
        L.marker(pos, { icon: createEventIcon(evt.venue) })
          .bindPopup(buildEventPopupHtml(evt), { className: 'daawat-popup', maxWidth: 280 })
          .addTo(layerGroup);
      }
    }

    for (const batch of visibleBatches) {
      if (!isValidGeoPoint(batch.location)) continue;
      const pos: L.LatLngExpression = [batch.location.lat, batch.location.lng];
      boundsPoints.push(pos);
      L.marker(pos, { icon: createBatchIcon(batch) })
        .bindPopup(buildBatchPopupHtml(batch, eventNameById.get(batch.eventId)), {
          className: 'daawat-popup',
          maxWidth: 290,
        })
        .addTo(layerGroup);
    }

    if (showNgos) {
      for (const ngo of ngos) {
        if (!isValidGeoPoint(ngo.location)) continue;
        const pos: L.LatLngExpression = [ngo.location.lat, ngo.location.lng];
        boundsPoints.push(pos);
        L.marker(pos, { icon: createNgoIcon(ngo.tier, ngo.name) })
          .bindPopup(buildNgoPopupHtml(ngo, activeReferencePoint, false), {
            className: 'daawat-popup',
            maxWidth: 270,
          })
          .addTo(layerGroup);
      }
    }

    const applyOverviewView = () => {
      runProgrammaticMove(map, () => {
        if (fitToPins && boundsPoints.length > 1) {
          map.fitBounds(L.latLngBounds(boundsPoints), { padding: [44, 44], maxZoom: 14 });
        } else {
          map.setView([center.lat, center.lng], zoom);
        }
      });
    };

    resetViewRef.current = applyOverviewView;

    if (!userInteractedRef.current && lastFitKeyRef.current !== fitKey) {
      lastFitKeyRef.current = fitKey;
      applyOverviewView();
    }
  }, [
    isFocusedMode,
    focusedBatch,
    focusedNgo,
    focusedEventName,
    originLabel,
    isCustomOrigin,
    focusedVenueLat,
    focusedVenueLng,
    focusedNgoLat,
    focusedNgoLng,
    effectiveOriginLat,
    effectiveOriginLng,
    routeKey,
    fitKey,
    recenterTrigger,
    activeRoadRoute,
    activeFilter,
    events,
    batches,
    ngos,
    eventNameById,
    center.lat,
    center.lng,
    zoom,
    fitToPins,
    onLocationChange,
    runProgrammaticMove,
  ]);

  const handleResetView = useCallback(() => {
    userInteractedRef.current = false;
    lastFitKeyRef.current = null;
    lastRouteFitKeyRef.current = null;
    resetViewRef.current();
  }, []);

  const filters: { id: MapFilter; label: string; count: number; dotColor?: string }[] = [
    { id: 'ALL', label: 'All', count: counts.all },
    { id: 'AVAILABLE', label: 'Available', count: counts.available, dotColor: '#16A34A' },
    { id: 'ESCALATED', label: 'Escalated', count: counts.escalated, dotColor: '#D97706' },
    { id: 'NGOS', label: 'NGOs', count: counts.ngos, dotColor: '#2563EB' },
  ];

  return (
    <div className="w-full overflow-hidden rounded-sm border border-[#E5E5E5] bg-white">
      {renderFilterBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-2.5 sm:px-4">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Filter map pins"
          >
            {filters.map((filter) => {
              const active = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(filter.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-medium leading-none tracking-[0.02em] whitespace-nowrap transition-colors',
                    active
                      ? 'border-[#1D4ED8] bg-[#2563EB] font-bold text-white'
                      : 'border-[#E5E5E5] bg-white text-[#525252] hover:border-[#D4D4D8] hover:bg-[#F8FAFC] hover:text-[#0A0A0A]',
                  )}
                >
                  {filter.dotColor && !active && (
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: filter.dotColor }}
                    />
                  )}
                  <span>{filter.label}</span>
                  <span
                    className={cn(
                      'font-mono text-[10px] font-semibold',
                      active ? 'text-white/85' : 'text-[#737373]',
                    )}
                  >
                    {filter.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold leading-none tracking-[0.05em] text-[#0A0A0A] whitespace-nowrap transition-colors hover:border-[#D4D4D8] hover:bg-[#F8FAFC]"
          >
            <Crosshair size={12} strokeWidth={2} className="shrink-0 text-[#2563EB]" />
            Recenter
          </button>
        </div>
      )}

      <div className={cn('relative overflow-hidden bg-[#F4F6F8]', className)}>
        <div
          ref={containerRef}
          className={cn('h-full w-full', pinningActive && 'cursor-crosshair')}
          aria-label={
            isFocusedMode
              ? 'Pickup venue and NGO route map'
              : 'Live rescue map centered on Jabalpur'
          }
        />

        {pinningActive && (
          <div className="pointer-events-none absolute left-1/2 top-2.5 z-[460] -translate-x-1/2 rounded-sm border border-[#1D4ED8] bg-[#2563EB] px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-white shadow-sm whitespace-nowrap">
            Click anywhere on the map to set your location
          </div>
        )}

        {!renderFilterBar && (
          <button
            type="button"
            onClick={handleResetView}
            className="absolute right-2.5 top-2.5 z-[450] inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase leading-none tracking-[0.1em] text-[#0A0A0A] shadow-sm transition-colors hover:bg-[#F8FAFC]"
          >
            <Crosshair size={11} strokeWidth={2} className="shrink-0 text-[#2563EB]" />
            Recenter
          </button>
        )}

        {isFocusedMode && resolvedRouteMeta && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[450] rounded-sm border border-[#E5E5E5] bg-white/95 px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums leading-none text-[#0A0A0A] shadow-sm">
            {resolvedRouteMeta.isRoadRoute && resolvedRouteMeta.durationMin !== null ? (
              <span>
                {resolvedRouteMeta.distanceKm.toFixed(1)} km &middot; ~
                {resolvedRouteMeta.durationMin} min drive
              </span>
            ) : (
              <span>~{resolvedRouteMeta.distanceKm.toFixed(1)} km straight-line</span>
            )}
          </div>
        )}

        {!loading && !hasAnyPins && (
          <div className="pointer-events-auto absolute inset-0 z-[500] flex items-center justify-center bg-white/92 p-4">
            <FlatEmptyState
              icon={MapPin}
              kicker="NO PINS YET"
              title="No locations on the map right now"
              description="No active events, open pickups, or partner NGOs were returned for this view."
              className="max-w-sm rounded-sm border-[#E5E5E5]"
            />
          </div>
        )}
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-[11px] font-medium leading-none tracking-[0.06em] text-[#525252]">
          {isFocusedMode ? (
            <>
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                  style={{
                    backgroundColor: focusedBatch
                      ? BATCH_STATUS_META[focusedBatch.status].color
                      : '#16A34A',
                  }}
                />
                {focusedBatch ? BATCH_STATUS_META[focusedBatch.status].label : 'PICKUP VENUE'}
              </span>
              {focusedNgo && (
                <>
                  <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{
                        backgroundColor: focusedNgo.tier === 'PRIMARY' ? '#2563EB' : '#64748B',
                      }}
                    />
                    {focusedNgo.tier} NGO
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                    <span
                      className={cn(
                        'w-5 border-t-2 border-[#2563EB]',
                        resolvedRouteMeta?.isRoadRoute ? 'border-solid' : 'border-dashed',
                      )}
                    />
                    {resolvedRouteMeta?.isRoadRoute ? 'DRIVING ROUTE' : 'DIRECT ROUTE'}
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#0F172A]" />
                EVENT VENUE
              </span>
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#16A34A]" />
                AVAILABLE
              </span>
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D97706]" />
                ESCALATED
              </span>
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#2563EB]" />
                PRIMARY NGO
              </span>
              <span className="inline-flex items-center gap-2 rounded-sm border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] whitespace-nowrap">
                <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#64748B]" />
                BACKUP NGO
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
