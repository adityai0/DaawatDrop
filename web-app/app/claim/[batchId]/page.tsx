'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { LocationPickerControls } from '@/components/LocationPickerControls';
import { FlatEmptyState, FlatErrorBanner, FlatMapSkeleton } from '@/components/flat-states';
import type { ResolvedMapRoute } from '@/components/RescueMap';
import { claimSurplus, getBatch, getEvent, getNgos } from '@/lib/api';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  formatDistanceKm,
  isValidGeoPoint,
} from '@/lib/geo';
import type {
  ClaimSurplusResult,
  Event,
  GeoPoint,
  NGO,
  SurplusBatch,
  SurplusBatchStatus,
} from '@/lib/types';
import { cn } from '@/lib/utils';

const RescueMap = dynamic(() => import('@/components/RescueMap'), {
  ssr: false,
  loading: () => <FlatMapSkeleton className="h-[320px] w-full rounded-none border-[#EAEAEA]" />,
});

const ETA_PRESETS = [15, 30, 45, 60] as const;

const STATUS_PILL_STYLES: Record<SurplusBatchStatus, { pill: string; dot: string; label: string }> =
  {
    AVAILABLE: {
      pill: 'border-[#16A34A]/40 bg-white text-[#16A34A]',
      dot: 'bg-[#16A34A] animate-pulse',
      label: 'AVAILABLE',
    },
    ESCALATED: {
      pill: 'border-[#B45309]/40 bg-white text-[#B45309]',
      dot: 'bg-[#B45309] animate-pulse',
      label: 'ESCALATED',
    },
    CLAIMED: {
      pill: 'border-[#0A0A0A] bg-[#0A0A0A] text-white',
      dot: 'bg-white',
      label: 'CLAIMED',
    },
    DELIVERED: {
      pill: 'border-[#15803D]/40 bg-[#F0FDF4] text-[#15803D]',
      dot: 'bg-[#15803D]',
      label: 'DELIVERED',
    },
    EXPIRED: {
      pill: 'border-[#EAEAEA] bg-[#FAFAFA] text-[#525252]',
      dot: 'bg-[#525252]',
      label: 'EXPIRED',
    },
  };

function ClaimStatusPill({ status }: { status: SurplusBatchStatus }) {
  const style = STATUS_PILL_STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-none border px-2.5 py-1.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.14em] whitespace-nowrap',
        style.pill,
      )}
    >
      <span className={cn('size-1.5 shrink-0', style.dot)} />
      {style.label}
    </span>
  );
}

function ClaimPortalSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading claim portal"
      className="min-h-screen w-full bg-white"
    >
      <div className="h-12 w-full border-b border-[#EAEAEA] bg-white px-4 sm:px-6 lg:px-10" />
      <div className="w-full px-4 py-6 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="border-b border-[#EAEAEA] pb-6">
              <div className="h-3 w-36 animate-pulse bg-[#F0F0F0]" />
              <div className="mt-3 h-9 w-2/3 animate-pulse bg-[#F0F0F0]" />
              <div className="mt-2 h-4 w-1/2 animate-pulse bg-[#F0F0F0]" />
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="h-16 animate-pulse border border-[#EAEAEA] bg-[#FAFAFA]" />
                <div className="h-16 animate-pulse border border-[#EAEAEA] bg-[#FAFAFA]" />
                <div className="h-16 animate-pulse border border-[#EAEAEA] bg-[#FAFAFA]" />
              </div>
            </div>
            <FlatMapSkeleton className="h-[320px] w-full rounded-none border-[#EAEAEA]" />
            <div className="h-44 w-full animate-pulse border border-[#EAEAEA] bg-[#FAFAFA]" />
          </div>
          <div className="lg:col-span-5">
            <div className="h-80 w-full animate-pulse border border-[#EAEAEA] bg-[#FAFAFA]" />
          </div>
        </div>
      </div>
    </main>
  );
}

function formatRemaining(
  pickupWindowEnd: string,
  nowMs: number,
): { label: string; expired: boolean } {
  const diffSec = Math.floor((Date.parse(pickupWindowEnd) - nowMs) / 1000);
  if (!Number.isFinite(diffSec) || diffSec <= 0) {
    return { label: '00:00:00', expired: true };
  }
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    expired: false,
  };
}

function formatDeadlineDateTime(value: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  return new Date(ms).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function ClaimBatchPortalContent() {
  const params = useParams<{ batchId: string }>();
  const searchParams = useSearchParams();
  const batchId = decodeURIComponent(params.batchId ?? '');
  const invitedNgoId = searchParams.get('ngo')?.trim() ?? '';
  const urlSig = searchParams.get('sig')?.trim() ?? '';
  const isNgoLockedBySig = Boolean(invitedNgoId && urlSig);

  const [batch, setBatch] = useState<SurplusBatch | null>(null);
  const [parentEvent, setParentEvent] = useState<Event | null>(null);
  const [ngos, setNgos] = useState<NGO[]>([]);
  const [selectedNgoId, setSelectedNgoId] = useState(() => invitedNgoId);
  const [allowSwitchNgo, setAllowSwitchNgo] = useState(false);
  const [pickupEtaMinutes, setPickupEtaMinutes] = useState('30');
  const [confirmedEtaMinutes, setConfirmedEtaMinutes] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [claimResponse, setClaimResponse] = useState<ClaimSurplusResult | null>(null);
  const [resolvedRoute, setResolvedRoute] = useState<ResolvedMapRoute | null>(null);
  const [volunteerLocation, setVolunteerLocation] = useState<GeoPoint | null>(null);
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [pinningActive, setPinningActive] = useState(false);

  const effectiveNgoId =
    isNgoLockedBySig || (Boolean(invitedNgoId) && !allowSwitchNgo)
      ? invitedNgoId
      : selectedNgoId || invitedNgoId;

  const loadBatchAndContext = useCallback(
    async (isManualSync = false) => {
      if (!batchId) return;
      if (isManualSync) setSyncing(true);
      setError('');
      try {
        const fetchedBatch = await getBatch(batchId);
        setBatch(fetchedBatch);
        const [ngoList, eventRes] = await Promise.all([
          getNgos(fetchedBatch.city),
          getEvent(fetchedBatch.eventId).catch(() => null),
        ]);
        setNgos(ngoList);
        if (eventRes?.event) setParentEvent(eventRes.event);
        setSelectedNgoId((prev) => prev || invitedNgoId || ngoList[0]?.ngoId || '');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load batch.');
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [batchId, invitedNgoId],
  );

  useEffect(() => {
    if (!batchId) return;
    let cancelled = false;

    getBatch(batchId)
      .then(async (fetchedBatch) => {
        if (cancelled) return;
        setBatch(fetchedBatch);
        const [ngoList, eventRes] = await Promise.all([
          getNgos(fetchedBatch.city),
          getEvent(fetchedBatch.eventId).catch(() => null),
        ]);
        if (cancelled) return;
        setNgos(ngoList);
        if (eventRes?.event) setParentEvent(eventRes.event);
        setSelectedNgoId((prev) => prev || invitedNgoId || ngoList[0]?.ngoId || '');
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load batch.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [batchId, invitedNgoId]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!batch || (batch.status !== 'AVAILABLE' && batch.status !== 'ESCALATED')) {
      return;
    }

    const poll = setInterval(() => {
      getBatch(batchId)
        .then((latest) => setBatch(latest))
        .catch(() => {
          // Keep current state if transient poll fails
        });
    }, 5000);

    return () => clearInterval(poll);
  }, [batch, batchId]);

  const activeNgo = useMemo(() => {
    if (batch?.status === 'CLAIMED' && batch.claimedByNgoId) {
      return ngos.find((n) => n.ngoId === batch.claimedByNgoId) ?? null;
    }
    if (!effectiveNgoId) return null;
    return ngos.find((n) => n.ngoId === effectiveNgoId) ?? null;
  }, [batch, effectiveNgoId, ngos]);

  const invitedNgo = useMemo(
    () => (invitedNgoId ? (ngos.find((n) => n.ngoId === invitedNgoId) ?? null) : null),
    [invitedNgoId, ngos],
  );

  const effectiveOrigin = useMemo<GeoPoint | null>(() => {
    if (isValidGeoPoint(volunteerLocation)) return volunteerLocation;
    if (isValidGeoPoint(activeNgo?.location)) return activeNgo.location;
    return null;
  }, [volunteerLocation, activeNgo]);

  const isCustomOrigin = isValidGeoPoint(volunteerLocation);
  const originDisplayName = isCustomOrigin ? 'your location' : (activeNgo?.name ?? 'selected NGO');

  const handleVolunteerLocationPicked = useCallback((point: GeoPoint) => {
    setVolunteerLocation(point);
    setRecenterTrigger((prev) => prev + 1);
  }, []);

  const handleMapLocationChange = useCallback((point: GeoPoint) => {
    setVolunteerLocation(point);
    setPinningActive(false);
  }, []);

  const straightLineDistance = useMemo(() => {
    if (!batch || !isValidGeoPoint(batch.location) || !isValidGeoPoint(effectiveOrigin)) {
      return null;
    }
    return formatDistanceKm(calculateDistanceKm(batch.location, effectiveOrigin));
  }, [batch, effectiveOrigin]);

  const handleClaim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!batch || !effectiveNgoId) return;

    setSubmitting(true);
    setError('');
    const selectedNgo = ngos.find((n) => n.ngoId === effectiveNgoId);
    const etaNum = Number(pickupEtaMinutes);
    const validEta = Number.isFinite(etaNum) && etaNum > 0 ? etaNum : undefined;

    try {
      const result = await claimSurplus(batch.batchId, {
        ngoId: effectiveNgoId,
        ngoName: selectedNgo?.name,
        ...(validEta !== undefined ? { pickupEtaMinutes: validEta } : {}),
        ...(urlSig ? { sig: urlSig } : {}),
      });

      setClaimResponse(result);

      if (result.status === 200) {
        setConfirmedEtaMinutes(validEta ?? null);
        if (result.data.batch) {
          setBatch(result.data.batch);
        }
      } else if (result.status === 409) {
        const latest = await getBatch(batch.batchId).catch(() => null);
        if (latest) setBatch(latest);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error while claiming batch.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <ClaimPortalSkeleton />;
  }

  if (!batch) {
    return (
      <main className="min-h-screen w-full bg-white px-4 py-8 sm:px-6 lg:px-10">
        <FlatErrorBanner
          title="BATCH NOT LOADED"
          message={error || `Surplus batch ${batchId} could not be found.`}
          onRetry={() => void loadBatchAndContext(true)}
          className="rounded-none border-[#EAEAEA]"
        />
        <Link
          href="/#live-map"
          className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.12em] text-[#0A0A0A] hover:underline"
        >
          <ArrowLeft size={13} strokeWidth={1.75} /> Back to Live Map
        </Link>
      </main>
    );
  }

  const countdown = formatRemaining(batch.pickupWindowEnd, nowMs);
  const canClaim = batch.status === 'AVAILABLE' || batch.status === 'ESCALATED';
  const directionsUrl = isValidGeoPoint(batch.location)
    ? buildGoogleMapsDirectionsUrl(batch.location, effectiveOrigin)
    : '';
  const headlineTitle = parentEvent?.name?.trim() || batch.venue;
  const venueLine = parentEvent?.name?.trim() ? `${batch.venue}, ${batch.city}` : batch.city;
  const showSafetyDetails = Boolean(
    batch.pickupWindowEnd ||
    parentEvent?.tempC !== undefined ||
    parentEvent?.expectedHeadcount !== undefined ||
    batch.escalationCount > 0,
  );

  return (
    <main className="min-h-screen w-full bg-white text-[#0A0A0A]">
      {/* Slim Flat Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#EAEAEA] bg-white/95 backdrop-blur-sm">
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link
              href="/#live-map"
              className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-[#525252] transition-colors hover:text-[#0A0A0A]"
            >
              <ArrowLeft size={13} strokeWidth={1.6} className="shrink-0" />
              <span>Back to Live Map</span>
            </Link>
            <span className="hidden h-4 w-px bg-[#EAEAEA] sm:block" aria-hidden="true" />
            <Link href="/" className="hidden items-center gap-2 sm:flex">
              <Image
                src="/dd_logo.png"
                alt="DaawatDrop"
                width={2048}
                height={2048}
                className="h-5 w-5 object-contain"
              />
              <span className="text-sm font-semibold leading-none tracking-[0.02em] text-[#0A0A0A]">
                DaawatDrop
              </span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-none border border-[#EAEAEA] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-[10px] leading-none tracking-[0.08em] text-[#525252]">
              BATCH <strong className="ml-1.5 font-medium text-[#0A0A0A]">{batch.batchId}</strong>
            </span>
            <ClaimStatusPill status={batch.status} />
            <button
              type="button"
              onClick={() => void loadBatchAndContext(true)}
              disabled={syncing}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-none border border-[#EAEAEA] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase leading-none tracking-[0.12em] text-[#0A0A0A] transition-colors hover:bg-[#FAFAFA] disabled:opacity-50"
            >
              <RefreshCw size={11} strokeWidth={1.75} className={cn(syncing && 'animate-spin')} />
              Sync
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Responsive Workspace */}
      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <FlatErrorBanner
            message={error}
            onRetry={() => void loadBatchAndContext(true)}
            className="mb-6 rounded-none border-[#EAEAEA]"
          />
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* LEFT COLUMN (7 cols): Details, Focused Map, Dish Table, Safety Strip */}
          <div className="min-w-0 space-y-6 lg:col-span-7">
            {/* 1. Headline Block */}
            <section className="border-b border-[#EAEAEA] pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#525252]">
                  PICKUP DETAILS
                </p>
                {canClaim && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase leading-none tracking-[0.12em] text-[#525252]">
                    <span className="size-1.5 shrink-0 animate-pulse bg-[#16A34A]" />
                    Live sync 5s
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
                {headlineTitle}
              </h1>

              <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#525252]">
                <MapPin size={14} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
                <span>{venueLine}</span>
              </p>

              <div className="mt-5 grid grid-cols-1 gap-px border border-[#EAEAEA] bg-[#EAEAEA] sm:grid-cols-3">
                <div className="bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                    Total Surplus
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold leading-none text-[#16A34A]">
                    {batch.totalKg} kg
                  </p>
                </div>
                <div className="bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                    Estimated Meals
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-semibold leading-none text-[#0A0A0A]">
                    ~{batch.estimatedServings}
                  </p>
                </div>
                <div className="bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                    Window Remaining
                  </p>
                  <p
                    className={cn(
                      'mt-1.5 inline-flex items-center gap-1.5 font-mono text-xl font-semibold leading-none',
                      countdown.expired ? 'text-[#B45309]' : 'text-[#0A0A0A]',
                    )}
                  >
                    <Clock size={15} strokeWidth={1.6} className="shrink-0" />
                    {countdown.expired ? 'EXPIRED' : countdown.label}
                  </p>
                </div>
              </div>
            </section>

            {/* 2. Interactive Focused Pickup Map */}
            <section>
              <RescueMap
                focusedBatch={batch}
                focusedNgo={activeNgo}
                focusedEventName={parentEvent?.name}
                originLocation={effectiveOrigin}
                originLabel={isCustomOrigin ? 'Your location' : activeNgo?.name}
                isCustomOrigin={isCustomOrigin}
                recenterTrigger={recenterTrigger}
                pinningActive={pinningActive}
                onLocationChange={handleMapLocationChange}
                onRouteResolved={setResolvedRoute}
                loading={false}
                showControls={false}
                showLegend={true}
                className="h-[300px] w-full sm:h-[340px]"
              />

              <div className="mt-2 space-y-3 rounded-sm border border-[#EAEAEA] bg-white px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-[#525252]">
                    {resolvedRoute?.isRoadRoute &&
                    resolvedRoute.durationMin !== null &&
                    effectiveOrigin ? (
                      <span>
                        <strong className="font-semibold text-[#0A0A0A]">
                          {resolvedRoute.distanceKm.toFixed(1)} km by road &middot; ~
                          {resolvedRoute.durationMin} min
                        </strong>{' '}
                        from {originDisplayName}
                      </span>
                    ) : straightLineDistance && effectiveOrigin ? (
                      <span>
                        <strong className="font-semibold text-[#0A0A0A]">
                          {straightLineDistance} straight-line
                        </strong>{' '}
                        from {originDisplayName}
                      </span>
                    ) : (
                      <span>
                        {isValidGeoPoint(batch.location)
                          ? 'Use your location or select an NGO to preview route distance.'
                          : 'Venue coordinates unavailable.'}
                      </span>
                    )}
                  </div>

                  {directionsUrl && (
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-medium tracking-[0.04em] text-[#0A0A0A] underline underline-offset-4 transition-colors hover:text-[#16A34A]"
                    >
                      Open in Google Maps &rarr;
                    </a>
                  )}
                </div>

                <div className="border-t border-[#EAEAEA] pt-3">
                  <LocationPickerControls
                    pinningActive={pinningActive}
                    onPinningToggle={setPinningActive}
                    onLocationPicked={handleVolunteerLocationPicked}
                    hasCustomLocation={isCustomOrigin}
                    onResetLocation={
                      isValidGeoPoint(activeNgo?.location)
                        ? () => {
                            setVolunteerLocation(null);
                            setPinningActive(false);
                            setRecenterTrigger((prev) => prev + 1);
                          }
                        : undefined
                    }
                  />
                </div>
              </div>
            </section>

            {/* 3. Dish Breakdown Table */}
            <section className="border border-[#EAEAEA] bg-white">
              <div className="border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-3">
                <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#525252]">
                  DISH BREAKDOWN
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#525252]">
                      <th className="px-4 py-2.5">Dish</th>
                      <th className="px-4 py-2.5 text-right">Quantity (kg)</th>
                      <th className="px-4 py-2.5 text-right">Est. Servings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAEAEA]">
                    {batch.items.map((item, idx) => (
                      <tr key={`${item.name}-${idx}`} className="hover:bg-[#FAFAFA]">
                        <td className="px-4 py-3 text-[#0A0A0A]">
                          <span className="font-medium">{item.name}</span>
                          <span
                            className={cn(
                              'ml-2 font-mono text-[10px] uppercase tracking-[0.08em]',
                              item.isVeg ? 'text-[#16A34A]' : 'text-[#B45309]',
                            )}
                          >
                            {item.isVeg ? 'VEG' : 'NON-VEG'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-medium text-[#0A0A0A]">
                          {item.surplusKg} kg
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#525252]">
                          ~{Math.floor(item.surplusKg / 0.35)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#EAEAEA] bg-[#FAFAFA] font-mono text-xs font-semibold text-[#0A0A0A]">
                      <td className="px-4 py-3 uppercase tracking-[0.1em]">Total</td>
                      <td className="px-4 py-3 text-right text-[#16A34A]">{batch.totalKg} kg</td>
                      <td className="px-4 py-3 text-right">~{batch.estimatedServings}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* 4. Pickup & Safety Details Strip (only real API fields) */}
            {showSafetyDetails && (
              <section className="grid grid-cols-1 gap-px border border-[#EAEAEA] bg-[#EAEAEA] sm:grid-cols-2 md:grid-cols-3">
                <div className="bg-white p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                    Pickup Deadline
                  </p>
                  <p className="mt-1.5 font-mono text-sm font-medium text-[#0A0A0A]">
                    {formatDeadlineDateTime(batch.pickupWindowEnd)}
                  </p>
                </div>

                {parentEvent?.tempC !== undefined && (
                  <div className="bg-white p-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                      Event Temperature
                    </p>
                    <p className="mt-1.5 font-mono text-sm font-medium text-[#0A0A0A]">
                      {parentEvent.tempC}°C
                      {parentEvent.tempC < 12 && (
                        <span className="ml-2 font-sans text-xs font-normal text-[#525252]">
                          Cool evening
                        </span>
                      )}
                    </p>
                  </div>
                )}

                {parentEvent?.expectedHeadcount !== undefined && (
                  <div className="bg-white p-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                      Guest Turnout
                    </p>
                    <p className="mt-1.5 font-mono text-sm font-medium text-[#0A0A0A]">
                      {parentEvent.actualHeadcount ?? parentEvent.expectedHeadcount} /{' '}
                      {parentEvent.expectedHeadcount}
                    </p>
                  </div>
                )}

                {batch.escalationCount > 0 && (
                  <div className="bg-white p-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                      Dispatch Status
                    </p>
                    <p className="mt-1.5 font-mono text-sm font-medium text-[#B45309]">
                      Escalation #{batch.escalationCount}
                    </p>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* RIGHT COLUMN (5 cols): Sticky Claim Action Panel */}
          <aside className="min-w-0 lg:col-span-5 lg:sticky lg:top-[72px] lg:self-start">
            <div className="border border-[#EAEAEA] bg-white">
              <div className="border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-4">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#525252]">
                  PICKUP CONFIRMATION
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-[0.01em] text-[#0A0A0A]">
                  {canClaim
                    ? 'Confirm surplus pickup'
                    : batch.status === 'CLAIMED'
                      ? 'Pickup already claimed'
                      : batch.status === 'DELIVERED'
                        ? 'Pickup delivered'
                        : 'Pickup window closed'}
                </h2>
              </div>

              <div className="space-y-5 p-5">
                {/* Response Banners (200 OK / 409 Conflict / 403 Forbidden) */}
                {claimResponse && (
                  <div
                    role="status"
                    className={cn(
                      'rounded-none border p-4',
                      claimResponse.status === 200
                        ? 'border-[#16A34A]/45 bg-[#FAFAFA]'
                        : claimResponse.status === 409
                          ? 'border-[#B45309]/45 bg-[#FAFAFA]'
                          : 'border-rose-300 bg-[#FAFAFA]',
                    )}
                  >
                    <div className="flex items-center gap-2">
                      {claimResponse.status === 200 ? (
                        <CheckCircle2
                          size={15}
                          strokeWidth={1.75}
                          className="shrink-0 text-[#16A34A]"
                        />
                      ) : claimResponse.status === 403 ? (
                        <ShieldAlert
                          size={15}
                          strokeWidth={1.75}
                          className="shrink-0 text-rose-700"
                        />
                      ) : (
                        <Lock size={15} strokeWidth={1.75} className="shrink-0 text-[#B45309]" />
                      )}
                      <span
                        className={cn(
                          'font-mono text-[11px] font-semibold uppercase tracking-[0.12em]',
                          claimResponse.status === 200
                            ? 'text-[#16A34A]'
                            : claimResponse.status === 409
                              ? 'text-[#B45309]'
                              : 'text-rose-700',
                        )}
                      >
                        {claimResponse.status === 200
                          ? '200 OK · CLAIM CONFIRMED'
                          : claimResponse.status === 409
                            ? '409 CONFLICT · ALREADY CLAIMED'
                            : claimResponse.status === 403
                              ? '403 FORBIDDEN · INVALID LINK'
                              : `HTTP ${claimResponse.status} · REJECTED`}
                      </span>
                    </div>

                    {claimResponse.status === 200 && (
                      <div className="mt-2.5 space-y-1.5 text-sm text-[#0A0A0A]">
                        <p>
                          Reserved for{' '}
                          <strong className="font-semibold">
                            {claimResponse.data.batch?.claimedByNgoName ??
                              activeNgo?.name ??
                              'your organization'}
                          </strong>
                          .
                        </p>
                        <p className="font-mono text-xs text-[#525252]">
                          {claimResponse.data.batch?.claimedAt
                            ? `Confirmed at ${new Date(claimResponse.data.batch.claimedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                            : 'Confirmed just now'}
                          {confirmedEtaMinutes !== null ? ` · ETA ${confirmedEtaMinutes} min` : ''}
                        </p>
                        {directionsUrl && (
                          <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 font-mono text-xs font-medium text-[#0A0A0A] underline underline-offset-4 hover:text-[#16A34A]"
                          >
                            Open directions &rarr;
                          </a>
                        )}
                      </div>
                    )}

                    {claimResponse.status === 409 && (
                      <p className="mt-2 text-sm text-[#525252]">
                        Another NGO claimed this batch first. Live state has been refreshed below.
                        {batch.claimedByNgoName ? ` Claimed by ${batch.claimedByNgoName}.` : ''}
                      </p>
                    )}

                    {claimResponse.status === 403 && (
                      <p className="mt-2 text-sm text-[#525252]">
                        This claim link signature is invalid or tampered with. Open the original
                        link sent to your NGO inbox.
                      </p>
                    )}

                    {claimResponse.status !== 200 &&
                      claimResponse.status !== 409 &&
                      claimResponse.status !== 403 && (
                        <p className="mt-2 text-sm text-[#525252]">
                          {claimResponse.data.message ??
                            claimResponse.data.error ??
                            'Unable to confirm this pickup right now.'}
                        </p>
                      )}
                  </div>
                )}

                {canClaim ? (
                  ngos.length === 0 && !invitedNgoId ? (
                    <FlatEmptyState
                      icon={Building2}
                      kicker="NO NGOS REGISTERED"
                      title={`No NGOs registered for ${batch.city}`}
                      description="Register a partner NGO before confirming a surplus pickup."
                      action={
                        <Link
                          href="/host/ngos"
                          className="inline-flex h-9 items-center rounded-none bg-[#0A0A0A] px-4 font-mono text-xs font-medium text-white hover:bg-[#262626]"
                        >
                          Register NGO
                        </Link>
                      }
                      className="rounded-none border-[#EAEAEA]"
                    />
                  ) : (
                    <form onSubmit={handleClaim} className="space-y-5">
                      {invitedNgoId && (
                        <div className="border border-[#EAEAEA] bg-[#FAFAFA] p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center rounded-none border border-[#0A0A0A] bg-[#0A0A0A] px-2 py-1 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-white">
                                INVITED NGO
                              </span>
                              {urlSig && (
                                <span className="inline-flex items-center gap-1.5 rounded-none border border-[#16A34A]/40 bg-white px-2 py-1 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] text-[#16A34A]">
                                  <ShieldCheck size={11} strokeWidth={1.75} className="shrink-0" />
                                  SIGNED LINK
                                </span>
                              )}
                            </div>

                            {!urlSig && ngos.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setAllowSwitchNgo((prev) => !prev)}
                                className="cursor-pointer font-mono text-[11px] text-[#525252] underline hover:text-[#0A0A0A]"
                              >
                                {allowSwitchNgo ? 'Lock to invited' : 'Switch NGO'}
                              </button>
                            )}
                          </div>

                          <p className="mt-2.5 text-sm font-semibold text-[#0A0A0A]">
                            {invitedNgo?.name ?? invitedNgoId}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#525252]">
                            {invitedNgo && <span>{invitedNgo.tier} NGO</span>}
                            {invitedNgo?.contactPhone && <span>{invitedNgo.contactPhone}</span>}
                            {straightLineDistance && <span>{straightLineDistance} away</span>}
                          </div>
                        </div>
                      )}

                      {(!invitedNgoId || (!urlSig && allowSwitchNgo)) && (
                        <div>
                          <label
                            htmlFor="ngo-select"
                            className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#525252]"
                          >
                            Select NGO ({batch.city})
                          </label>
                          <select
                            id="ngo-select"
                            value={effectiveNgoId}
                            onChange={(e) => setSelectedNgoId(e.target.value)}
                            required
                            className="mt-2 h-11 w-full rounded-none border border-[#EAEAEA] bg-white px-3 text-sm text-[#0A0A0A] outline-none transition-colors focus:border-[#0A0A0A]"
                          >
                            {ngos.map((ngo) => (
                              <option key={ngo.ngoId} value={ngo.ngoId}>
                                {ngo.name} ({ngo.tier})
                              </option>
                            ))}
                          </select>
                          {activeNgo && (
                            <p className="mt-2 font-mono text-[11px] text-[#525252]">
                              {activeNgo.tier} NGO · {activeNgo.contactPhone}
                              {straightLineDistance ? ` · ${straightLineDistance} away` : ''}
                            </p>
                          )}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="eta-input"
                          className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#525252]"
                        >
                          Pickup ETA
                        </label>
                        <div className="mt-2 grid grid-cols-4 gap-1.5">
                          {ETA_PRESETS.map((minutes) => {
                            const selected = Number(pickupEtaMinutes) === minutes;
                            return (
                              <button
                                key={minutes}
                                type="button"
                                onClick={() => setPickupEtaMinutes(String(minutes))}
                                className={cn(
                                  'h-9 cursor-pointer rounded-none border font-mono text-xs transition-colors',
                                  selected
                                    ? 'border-[#0A0A0A] bg-[#0A0A0A] font-medium text-white'
                                    : 'border-[#EAEAEA] bg-white text-[#525252] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]',
                                )}
                              >
                                {minutes} min
                              </button>
                            );
                          })}
                        </div>
                        <input
                          id="eta-input"
                          type="number"
                          min={1}
                          max={240}
                          value={pickupEtaMinutes}
                          onChange={(e) => setPickupEtaMinutes(e.target.value)}
                          placeholder="Custom minutes"
                          className="mt-2 h-10 w-full rounded-none border border-[#EAEAEA] bg-white px-3 font-mono text-sm text-[#0A0A0A] outline-none transition-colors focus:border-[#0A0A0A]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting || !effectiveNgoId}
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-none bg-[#0A0A0A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#262626] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {submitting ? (
                          'Confirming pickup...'
                        ) : (
                          <>
                            <span>Confirm surplus pickup</span>
                            <ArrowRight size={15} strokeWidth={1.75} className="shrink-0" />
                          </>
                        )}
                      </button>

                      <p className="font-mono text-[11px] leading-relaxed text-[#525252]">
                        First confirmed claim locks this batch for exclusive pickup.
                      </p>
                    </form>
                  )
                ) : (
                  <div className="space-y-4">
                    <div className="border border-[#EAEAEA] bg-[#FAFAFA] p-4">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#0A0A0A]">
                        {batch.status === 'DELIVERED' ? (
                          <CheckCircle2
                            size={13}
                            strokeWidth={1.75}
                            className="shrink-0 text-[#15803D]"
                          />
                        ) : (
                          <Lock size={13} strokeWidth={1.75} className="shrink-0 text-[#525252]" />
                        )}
                        <span>
                          {batch.status === 'CLAIMED'
                            ? 'CLAIMED RECEIPT'
                            : batch.status === 'DELIVERED'
                              ? 'DELIVERED RECEIPT'
                              : 'WINDOW EXPIRED'}
                        </span>
                      </div>

                      {batch.status === 'CLAIMED' || batch.status === 'DELIVERED' ? (
                        <div className="mt-3 space-y-1.5 text-sm">
                          <p className="text-[#525252]">
                            {batch.status === 'DELIVERED' ? 'Delivered to ' : 'Claimed by '}
                            <strong className="font-semibold text-[#0A0A0A]">
                              {batch.claimedByNgoName ?? batch.claimedByNgoId ?? 'Verified NGO'}
                            </strong>
                          </p>
                          {batch.status === 'DELIVERED' && batch.deliveredAt ? (
                            <p className="font-mono text-xs text-[#15803D]">
                              Delivered on {new Date(batch.deliveredAt).toLocaleString()}
                            </p>
                          ) : (
                            batch.claimedAt && (
                              <p className="font-mono text-xs text-[#525252]">
                                {new Date(batch.claimedAt).toLocaleString()}
                              </p>
                            )
                          )}
                          {confirmedEtaMinutes !== null && batch.status === 'CLAIMED' && (
                            <p className="font-mono text-xs text-[#525252]">
                              Reported ETA: {confirmedEtaMinutes} min
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2.5 text-sm text-[#525252]">
                          The pickup window has ended and this batch can no longer be claimed.
                        </p>
                      )}
                    </div>

                    {batch.status === 'CLAIMED' && directionsUrl && (
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-none border border-[#EAEAEA] bg-white px-4 font-mono text-xs font-medium text-[#0A0A0A] transition-colors hover:bg-[#FAFAFA]"
                      >
                        <ExternalLink size={13} strokeWidth={1.75} className="shrink-0" />
                        Open directions in Google Maps
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

export default function ClaimBatchPortalPage() {
  return (
    <Suspense fallback={<ClaimPortalSkeleton />}>
      <ClaimBatchPortalContent />
    </Suspense>
  );
}
