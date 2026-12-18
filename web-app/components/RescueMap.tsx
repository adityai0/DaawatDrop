'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { STATUS_STYLES } from '@/components/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import type { Event, GeoPoint, NGO, SurplusBatch } from '@/lib/types';

export interface RescueMapProps {
  events?: Event[];
  batches?: SurplusBatch[];
  ngos?: NGO[];
  loading?: boolean;
  center?: GeoPoint;
  zoom?: number;
  className?: string;
}

const DEFAULT_JABALPUR_CENTER: GeoPoint = { lat: 23.1686, lng: 79.9339 };

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createPinIcon(color: string, pulse: boolean, label: string): L.DivIcon {
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-5px;background:${color};opacity:0.25;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
    : '';
  return L.divIcon({
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -9],
    html: `
      <div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;" title="${escapeHtml(label)}">
        ${pulseRing}
        <span style="position:relative;width:12px;height:12px;background:${color};border:2px solid #ffffff;outline:1px solid #09090b;"></span>
      </div>
    `,
  });
}

function createNgoIcon(tier: NGO['tier'], name: string): L.DivIcon {
  const color = tier === 'PRIMARY' ? '#14532D' : '#526057';
  return L.divIcon({
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -8],
    html: `
      <div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;" title="${escapeHtml(name)}">
        <span style="width:10px;height:10px;transform:rotate(45deg);background:${color};border:2px solid #FFFFFF;outline:1px solid ${color};"></span>
      </div>
    `,
  });
}

export default function RescueMap({
  events = [],
  batches = [],
  ngos = [],
  loading = false,
  center = DEFAULT_JABALPUR_CENTER,
  zoom = 13,
  className = 'h-[400px] w-full',
}: RescueMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const hasPins = events.length > 0 || batches.length > 0 || ngos.length > 0;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      referrerPolicy: 'strict-origin-when-cross-origin',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [center.lat, center.lng, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    for (const evt of events) {
      if (!evt.location) continue;
      const pos: L.LatLngExpression = [evt.location.lat, evt.location.lng];
      boundsPoints.push(pos);

      const marker = L.marker(pos, {
        icon: createPinIcon('#141815', false, evt.venue),
      });
      marker.bindPopup(
        `<div style="min-width:210px;">
          <div style="font-size:10px;font-family:monospace;color:#14532D;text-transform:uppercase;letter-spacing:.08em;font-weight:600;">EVENT VENUE</div>
          <div style="margin-top:3px;font-weight:700;font-size:13px;color:#141815;">${escapeHtml(evt.name)}</div>
          <div style="margin-top:2px;font-size:12px;color:#526057;">${escapeHtml(evt.venue)} · ${escapeHtml(evt.city)}</div>
          <div style="margin-top:8px;font-size:11px;font-family:monospace;color:#141815;">Headcount: ${evt.actualHeadcount ?? evt.expectedHeadcount}/${evt.expectedHeadcount}</div>
          <a href="/host/${encodeURIComponent(evt.eventId)}" style="display:inline-block;margin-top:10px;padding:6px 10px;background:#14532D;color:#F9FCFA;border-radius:2px;font-family:monospace;font-weight:600;font-size:11px;text-decoration:none;">Open Host Console →</a>
        </div>`,
        { className: 'daawat-popup' },
      );
      marker.addTo(layerGroup);
    }

    for (const batch of batches) {
      if (!batch.location) continue;
      const pos: L.LatLngExpression = [batch.location.lat, batch.location.lng];
      boundsPoints.push(pos);

      const style = STATUS_STYLES[batch.status];
      const shouldPulse = batch.status === 'AVAILABLE' || batch.status === 'ESCALATED';
      const marker = L.marker(pos, {
        icon: createPinIcon(style.hex, shouldPulse, batch.venue),
      });
      marker.bindPopup(
        `<div style="min-width:220px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10px;font-family:monospace;color:${style.hex};font-weight:700;">${style.label}</span>
            <span style="font-size:10px;font-family:monospace;color:#526057;">${batch.totalKg} kg · ${batch.estimatedServings} meals</span>
          </div>
          <div style="margin-top:4px;font-weight:700;font-size:13px;color:#141815;">${escapeHtml(batch.venue)}</div>
          <div style="margin-top:2px;font-size:11px;font-family:monospace;color:#526057;">${escapeHtml(batch.batchId)}</div>
          <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
            <a href="/claim/${encodeURIComponent(batch.batchId)}" style="display:inline-block;padding:6px 10px;background:#14532D;color:#F9FCFA;border-radius:2px;font-family:monospace;font-weight:600;font-size:11px;text-decoration:none;">Claim Portal →</a>
            <a href="/host/${encodeURIComponent(batch.eventId)}" style="display:inline-block;padding:6px 10px;border:1px solid #E2EBE5;background:#FFFFFF;color:#141815;border-radius:2px;font-family:monospace;font-size:11px;text-decoration:none;">Host View</a>
          </div>
        </div>`,
        { className: 'daawat-popup' },
      );
      marker.addTo(layerGroup);
    }

    for (const ngo of ngos) {
      if (!ngo.location) continue;
      const pos: L.LatLngExpression = [ngo.location.lat, ngo.location.lng];
      boundsPoints.push(pos);

      const tierColor = ngo.tier === 'PRIMARY' ? '#14532D' : '#526057';
      const marker = L.marker(pos, {
        icon: createNgoIcon(ngo.tier, ngo.name),
      });
      marker.bindPopup(
        `<div style="min-width:200px;">
          <div style="font-size:10px;font-family:monospace;color:${tierColor};font-weight:700;">${escapeHtml(ngo.tier)} NGO</div>
          <div style="margin-top:3px;font-weight:700;font-size:13px;color:#141815;">${escapeHtml(ngo.name)}</div>
          <div style="margin-top:2px;font-size:12px;color:#526057;">${escapeHtml(ngo.city)} · ${escapeHtml(ngo.contactPhone)}</div>
        </div>`,
        { className: 'daawat-popup' },
      );
      marker.addTo(layerGroup);
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 14 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0]!, zoom);
    } else {
      map.setView([center.lat, center.lng], zoom);
    }
  }, [events, batches, ngos, center.lat, center.lng, zoom]);

  return (
    <div
      className={`relative overflow-hidden border border-[#E2EBE5] bg-[#EDF5F0] ${className}`}
    >
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Interactive light-mode rescue map"
      />
      {!loading && !hasPins && (
        <div className="pointer-events-auto absolute inset-0 z-[500] flex items-center justify-center bg-white/90 p-4">
          <EmptyState
            icon={MapPin}
            kicker="NO PINS RETURNED"
            title="No coordinates plotted yet"
            description="No active events, surplus batches, or NGOs were returned for the selected city."
            className="max-w-sm border-zinc-300"
          />
        </div>
      )}
    </div>
  );
}
