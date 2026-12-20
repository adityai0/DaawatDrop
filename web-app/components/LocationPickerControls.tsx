'use client';

import { Crosshair, Loader2, LocateFixed, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { GeoPoint } from '@/lib/types';
import { cn } from '@/lib/utils';

export interface LocationPickerControlsProps {
  pinningActive: boolean;
  onPinningToggle: (next: boolean) => void;
  onLocationPicked: (point: GeoPoint) => void;
  hasCustomLocation?: boolean;
  onResetLocation?: () => void;
  className?: string;
}

function getGeolocationErrorMessage(error: GeolocationPositionError): string {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'Location permission denied. Use "Pin on map" to place your start point.';
    case error.POSITION_UNAVAILABLE:
      return 'Location unavailable right now. Try "Pin on map" instead.';
    case error.TIMEOUT:
      return 'Location request timed out. Try again or use "Pin on map".';
    default:
      return 'Could not determine your location. Use "Pin on map" instead.';
  }
}

export function LocationPickerControls({
  pinningActive,
  onPinningToggle,
  onLocationPicked,
  hasCustomLocation = false,
  onResetLocation,
  className,
}: LocationPickerControlsProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const handleUseMyLocation = () => {
    setGeoError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser. Use "Pin on map" instead.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setGeoError('');
        onPinningToggle(false);
        onLocationPicked({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (err) => {
        setLocating(false);
        setGeoError(getGeolocationErrorMessage(err));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
      },
    );
  };

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium leading-none text-[#0A0A0A] whitespace-nowrap transition-colors hover:border-[#D4D4D8] hover:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {locating ? (
            <Loader2 size={13} strokeWidth={2} className="shrink-0 animate-spin text-[#2563EB]" />
          ) : (
            <LocateFixed size={13} strokeWidth={1.85} className="shrink-0 text-[#2563EB]" />
          )}
          <span>{locating ? 'Locating...' : 'Use my location'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setGeoError('');
            onPinningToggle(!pinningActive);
          }}
          aria-pressed={pinningActive}
          className={cn(
            'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 text-xs font-medium leading-none whitespace-nowrap transition-colors',
            pinningActive
              ? 'border-[#1D4ED8] bg-[#2563EB] font-semibold text-white hover:bg-[#1D4ED8]'
              : 'border-[#E5E5E5] bg-white text-[#0A0A0A] hover:border-[#D4D4D8] hover:bg-[#FAFAFA]',
          )}
        >
          <Crosshair size={13} strokeWidth={1.85} className="shrink-0" />
          <span>{pinningActive ? 'Done pinning' : 'Pin on map'}</span>
        </button>

        {hasCustomLocation && onResetLocation && (
          <button
            type="button"
            onClick={() => {
              setGeoError('');
              onResetLocation();
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-[#E5E5E5] bg-white px-2.5 text-xs font-medium leading-none text-[#525252] whitespace-nowrap transition-colors hover:border-[#D4D4D8] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]"
          >
            <RotateCcw size={12} strokeWidth={1.8} className="shrink-0" />
            <span>Reset to NGO</span>
          </button>
        )}
      </div>

      {geoError && (
        <p role="alert" className="font-mono text-[11px] leading-snug text-rose-700">
          {geoError}
        </p>
      )}
    </div>
  );
}
