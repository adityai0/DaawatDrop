'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Crosshair } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LocationPickerControls } from '@/components/LocationPickerControls';
import { isValidGeoPoint } from '@/lib/geo';
import type { GeoPoint } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface LocationPickerMapProps {
  value: GeoPoint;
  onChange: (point: GeoPoint) => void;
  pinLabel?: string;
  pinColor?: string;
  heightClassName?: string;
  className?: string;
}

const DEFAULT_JABALPUR_CENTER: GeoPoint = { lat: 23.1686, lng: 79.9339 };
const CARTO_API_KEY = (process.env.NEXT_PUBLIC_CARTO_API_KEY ?? '').trim();
const FONT_MONO = 'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createDraggablePinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [88, 24],
    iconAnchor: [11, 12],
    html: `
      <div style="display:flex;align-items:center;height:24px;white-space:nowrap;cursor:grab;">
        <span style="position:relative;width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-left:4px;">
          <span style="position:absolute;inset:-4px;border-radius:9999px;background:${color};opacity:0.26;animation:daawat-ping 2s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="position:relative;width:13px;height:13px;border-radius:9999px;background:${color};border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(15,23,42,0.35);display:block;"></span>
        </span>
        <span style="margin-left:6px;padding:2px 6px;border-radius:4px;background:#FFFFFF;border:1px solid ${color};box-shadow:0 1px 3px rgba(15,23,42,0.14);color:${color};font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.06em;line-height:1.1;white-space:nowrap;">${escapeHtml(label)}</span>
      </div>
    `,
  });
}

export default function LocationPickerMap({
  value,
  onChange,
  pinLabel = 'PIN',
  pinColor = '#2563EB',
  heightClassName = 'h-[230px]',
  className,
}: LocationPickerMapProps) {
  const [pinningActive, setPinningActive] = useState(false);

  const safePoint = isValidGeoPoint(value) ? value : DEFAULT_JABALPUR_CENTER;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const pinningActiveRef = useRef(pinningActive);
  const onChangeRef = useRef(onChange);
  const userInteractedRef = useRef(false);
  const programmaticMoveRef = useRef(false);

  useEffect(() => {
    pinningActiveRef.current = pinningActive;
  }, [pinningActive]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const runProgrammaticMove = useCallback((map: L.Map, fn: () => void) => {
    programmaticMoveRef.current = true;
    const clear = () => {
      programmaticMoveRef.current = false;
    };
    map.once('moveend', clear);
    try {
      fn();
    } finally {
      window.setTimeout(clear, 300);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [safePoint.lat, safePoint.lng],
      zoom: 13,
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
      if (pinningActiveRef.current) {
        onChangeRef.current({ lat: evt.latlng.lat, lng: evt.latlng.lng });
        setPinningActive(false);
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

    const marker = L.marker([safePoint.lat, safePoint.lng], {
      icon: createDraggablePinIcon(pinColor, pinLabel),
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChangeRef.current({ lat: pos.lat, lng: pos.lng });
    });

    mapRef.current = map;
    markerRef.current = marker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once; marker position updates are synchronized below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    marker.setLatLng([safePoint.lat, safePoint.lng]);
  }, [safePoint.lat, safePoint.lng]);

  const handleRecenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    userInteractedRef.current = false;
    runProgrammaticMove(map, () => {
      map.setView([safePoint.lat, safePoint.lng], Math.max(map.getZoom(), 15));
    });
  }, [runProgrammaticMove, safePoint.lat, safePoint.lng]);

  const handleGpsLocationPicked = useCallback(
    (point: GeoPoint) => {
      onChangeRef.current(point);
      const map = mapRef.current;
      const marker = markerRef.current;
      if (marker) {
        marker.setLatLng([point.lat, point.lng]);
      }
      if (map) {
        userInteractedRef.current = false;
        runProgrammaticMove(map, () => {
          map.setView([point.lat, point.lng], 15);
        });
      }
    },
    [runProgrammaticMove],
  );

  return (
    <div
      className={cn('space-y-2.5 rounded-sm border border-[#E5E5E5] bg-[#FAFAFA] p-3', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">
          Location Pin
        </span>
        <span className="font-mono text-[10px] text-[#525252]">
          {safePoint.lat.toFixed(5)}, {safePoint.lng.toFixed(5)}
        </span>
      </div>

      <LocationPickerControls
        pinningActive={pinningActive}
        onPinningToggle={setPinningActive}
        onLocationPicked={handleGpsLocationPicked}
      />

      <div
        className={cn(
          'relative w-full overflow-hidden rounded-sm border border-[#E5E5E5] bg-[#F4F6F8]',
          heightClassName,
        )}
      >
        <div
          ref={containerRef}
          className={cn('h-full w-full', pinningActive && 'cursor-crosshair')}
          aria-label="Pick location coordinates on map"
        />

        {pinningActive && (
          <div className="pointer-events-none absolute left-1/2 top-2 z-[460] -translate-x-1/2 rounded-sm border border-[#1D4ED8] bg-[#2563EB] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-white shadow-sm whitespace-nowrap">
            Click anywhere on the map to place pin
          </div>
        )}

        <button
          type="button"
          onClick={handleRecenter}
          className="absolute right-2 top-2 z-[450] inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#E5E5E5] bg-white px-2 py-1 font-mono text-[10px] font-bold uppercase leading-none tracking-[0.08em] text-[#0A0A0A] shadow-sm transition-colors hover:bg-[#F8FAFC]"
        >
          <Crosshair size={11} strokeWidth={2} className="shrink-0 text-[#2563EB]" />
          Recenter
        </button>
      </div>

      <p className="text-[11px] text-[#525252]">
        Drag the pin, click &ldquo;Pin on map&rdquo;, or use your browser GPS to fill latitude and
        longitude automatically.
      </p>
    </div>
  );
}
