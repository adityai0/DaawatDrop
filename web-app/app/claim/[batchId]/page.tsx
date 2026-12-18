'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import { NgoTierBadge, StatusBadge } from '@/components/status-badge';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { ClaimPortalSkeleton, MapSkeleton } from '@/components/ui/skeletons';
import { claimSurplus, getBatch, getNgos } from '@/lib/api';
import type { ClaimSurplusResult, NGO, SurplusBatch } from '@/lib/types';
import { cn } from '@/lib/utils';

const RescueMap = dynamic(() => import('@/components/RescueMap'), {
  ssr: false,
  loading: () => <MapSkeleton className="h-[260px] w-full" />,
});

function formatRemaining(
  pickupWindowEnd: string,
  nowMs: number,
): { label: string; expired: boolean } {
  const diffSec = Math.floor((Date.parse(pickupWindowEnd) - nowMs) / 1000);
  if (!Number.isFinite(diffSec) || diffSec <= 0) {
    return { label: '00:00:00 (EXPIRED)', expired: true };
  }
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    expired: false,
  };
}

function ClaimBatchPortalContent() {
  const params = useParams<{ batchId: string }>();
  const searchParams = useSearchParams();
  const batchId = decodeURIComponent(params.batchId ?? '');
  const invitedNgoId = searchParams.get('ngo')?.trim() ?? '';
  const urlSig = searchParams.get('sig')?.trim() ?? '';
  const isNgoLockedBySig = Boolean(invitedNgoId && urlSig);

  const [batch, setBatch] = useState<SurplusBatch | null>(null);
  const [ngos, setNgos] = useState<NGO[]>([]);
  const [selectedNgoId, setSelectedNgoId] = useState(() => invitedNgoId);
  const [allowSwitchNgo, setAllowSwitchNgo] = useState(false);
  const [pickupEtaMinutes, setPickupEtaMinutes] = useState('20');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [claimResponse, setClaimResponse] = useState<ClaimSurplusResult | null>(null);

  const effectiveNgoId =
    isNgoLockedBySig || (Boolean(invitedNgoId) && !allowSwitchNgo)
      ? invitedNgoId
      : selectedNgoId || invitedNgoId;

  const loadBatchAndNgos = useCallback(async () => {
    if (!batchId) return;
    setError('');
    try {
      const fetchedBatch = await getBatch(batchId);
      setBatch(fetchedBatch);
      const ngoList = await getNgos(fetchedBatch.city);
      setNgos(ngoList);
      setSelectedNgoId((prev) => prev || invitedNgoId || ngoList[0]?.ngoId || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load batch.');
    } finally {
      setLoading(false);
    }
  }, [batchId, invitedNgoId]);

  useEffect(() => {
    if (!batchId) return;
    let cancelled = false;

    getBatch(batchId)
      .then(async (fetchedBatch) => {
        if (cancelled) return;
        setBatch(fetchedBatch);
        const ngoList = await getNgos(fetchedBatch.city);
        if (cancelled) return;
        setNgos(ngoList);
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

  // Live 1-second countdown ticker
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-refresh status every 5 seconds while AVAILABLE or ESCALATED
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

  const handleClaim = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!batch || !effectiveNgoId) return;

    setSubmitting(true);
    setError('');
    const selectedNgo = ngos.find((n) => n.ngoId === effectiveNgoId);
    const etaNum = Number(pickupEtaMinutes);

    try {
      const result = await claimSurplus(batch.batchId, {
        ngoId: effectiveNgoId,
        ngoName: selectedNgo?.name,
        ...(Number.isFinite(etaNum) && etaNum > 0 ? { pickupEtaMinutes: etaNum } : {}),
        ...(urlSig ? { sig: urlSig } : {}),
      });

      setClaimResponse(result);

      if (result.status === 200 && result.data.batch) {
        setBatch(result.data.batch);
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
      <main className="w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
        <ErrorBanner
          title="BATCH NOT LOADED"
          message={error || `Surplus batch ${batchId} could not be found.`}
          onRetry={() => void loadBatchAndNgos()}
        />
        <Link
          href="/claim"
          className="mt-4 inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#14532D] hover:underline"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> Back to Rescue Feed
        </Link>
      </main>
    );
  }

  const countdown = formatRemaining(batch.pickupWindowEnd, nowMs);
  const canClaim = batch.status === 'AVAILABLE' || batch.status === 'ESCALATED';

  return (
    <main className="w-full bg-[#F9FCFA] text-[#141815]">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2EBE5] bg-[#FFFFFF] px-4 py-3.5 sm:px-6 lg:px-10 xl:px-14">
        <Link
          href="/claim"
          className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#526057] hover:text-[#14532D]"
        >
          <ArrowLeft size={13} strokeWidth={1.75} /> Active Surplus Pickups
        </Link>
        <div className="flex items-center gap-2">
          {canClaim && (
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#14532D]">
              <span className="size-1.5 animate-pulse rounded-full bg-[#14532D]" />
              AUTO-REFRESH 5S
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadBatchAndNgos()}
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-8 items-center gap-1.5 px-3 font-mono text-[11px]',
            )}
          >
            <RefreshCw size={12} strokeWidth={1.75} /> Sync
          </button>
        </div>
      </div>

      {/* Full-Width 2-Column Responsive Split */}
      <div className="w-full px-4 py-6 sm:px-6 lg:px-10 xl:px-14">
        {error && (
          <ErrorBanner message={error} onRetry={() => void loadBatchAndNgos()} className="mb-6" />
        )}

        <div className="grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* LEFT COLUMN: Venue Map, Countdown, Payload & Dish Breakdown */}
          <section className="p-4 sm:p-5 lg:col-span-7 lg:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge status={batch.status} />
                {batch.escalationCount > 0 && (
                  <span className="rounded-sm border border-amber-700/25 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-amber-800">
                    Escalation #{batch.escalationCount}
                  </span>
                )}
              </div>
              <div
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-xs font-bold',
                  countdown.expired
                    ? 'border-rose-700/25 bg-rose-50 text-rose-800'
                    : 'border-[#E2EBE5] bg-[#EDF5F0] text-[#141815]',
                )}
              >
                <Clock size={13} strokeWidth={1.75} className="text-[#14532D]" />
                {countdown.label}
              </div>
            </div>

            <h1 className="mt-4 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
              {batch.venue}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#526057]">
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} strokeWidth={1.75} className="text-[#14532D]" /> {batch.city}
              </span>
              <span className="font-mono text-[#526057]">
                ({batch.location.lat.toFixed(4)}, {batch.location.lng.toFixed(4)})
              </span>
              <span className="rounded-sm border border-[#E2EBE5] bg-[#EDF5F0] px-2 py-0.5 font-mono text-[11px] text-[#141815]">
                {batch.batchId}
              </span>
            </div>

            {/* Warm OpenStreetMap Mini-Map */}
            <div className="mt-6">
              <RescueMap
                batches={[batch]}
                center={batch.location}
                zoom={14}
                className="h-[260px] w-full"
              />
            </div>

            {/* Metrics Strip */}
            <div className="mt-6 grid grid-cols-2 divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#EDF5F0]">
              <div className="p-4 sm:p-5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                  Total Surplus
                </p>
                <p className="mt-1 font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#14532D]">
                  {batch.totalKg} kg
                </p>
              </div>
              <div className="p-4 sm:p-5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                  Estimated Servings
                </p>
                <p className="mt-1 flex items-center gap-1.5 font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#141815]">
                  <Utensils size={18} strokeWidth={1.75} className="text-[#14532D]" />{' '}
                  {batch.estimatedServings}
                </p>
              </div>
            </div>

            {/* Dish Breakdown Table */}
            <div className="mt-6 overflow-x-auto border border-[#E2EBE5] bg-[#FFFFFF]">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2EBE5] bg-[#EDF5F0] font-mono text-[11px] font-semibold uppercase tracking-wider text-[#526057]">
                    <th className="px-4 py-2.5">Dish Breakdown</th>
                    <th className="px-4 py-2.5">Diet</th>
                    <th className="px-4 py-2.5 text-right">Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EBE5]">
                  {batch.items.map((item) => (
                    <tr key={item.name} className="hover:bg-[#F9FCFA]">
                      <td className="px-4 py-2.5 font-medium text-[#141815]">{item.name}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            'rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase',
                            item.isVeg
                              ? 'border-[#14532D]/25 bg-[#EAF4EC] text-[#14532D]'
                              : 'border-amber-700/25 bg-amber-50 text-amber-800',
                          )}
                        >
                          {item.isVeg ? 'VEG' : 'NON-VEG'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-[#141815]">
                        {item.surplusKg} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* RIGHT COLUMN: NGO Claim Form & Live 200 OK / 409 Conflict / 403 Forbidden Lock Panel */}
          <section className="flex flex-col justify-between bg-[#EDF5F0] p-4 sm:p-5 lg:col-span-5 lg:p-7">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                ATOMIC CLAIM LOCK
              </p>
              <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#141815]">
                Reserve Surplus Pickup
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#526057]">
                DynamoDB conditional locking guarantees single-NGO ownership across concurrent tabs.
              </p>

              {/* HTTP Status Banners (200 OK / 409 Conflict / 403 Forbidden) */}
              {claimResponse && (
                <div
                  role="status"
                  className={cn(
                    'mt-5 rounded-sm border p-4',
                    claimResponse.status === 200
                      ? 'border-[#14532D]/30 bg-[#EAF4EC]'
                      : claimResponse.status === 409 || claimResponse.status === 403
                        ? 'border-rose-700/30 bg-rose-50'
                        : 'border-amber-700/30 bg-amber-50',
                  )}
                >
                  <div className="flex items-center gap-2">
                    {claimResponse.status === 200 ? (
                      <CheckCircle2 size={16} strokeWidth={1.75} className="text-[#14532D]" />
                    ) : claimResponse.status === 403 ? (
                      <ShieldAlert size={16} strokeWidth={1.75} className="text-rose-800" />
                    ) : (
                      <Lock size={16} strokeWidth={1.75} className="text-rose-800" />
                    )}
                    <span
                      className={cn(
                        'rounded-sm px-2 py-0.5 font-mono text-xs font-bold uppercase',
                        claimResponse.status === 200
                          ? 'bg-[#14532D] text-[#F9FCFA]'
                          : 'bg-rose-800 text-[#F9FCFA]',
                      )}
                    >
                      {claimResponse.status === 200
                        ? '200 OK'
                        : claimResponse.status === 409
                          ? '409 CONFLICT'
                          : claimResponse.status === 403
                            ? '403 FORBIDDEN'
                            : `HTTP ${claimResponse.status}`}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-xs font-semibold text-[#141815]">
                    {claimResponse.status === 200
                      ? 'CLAIMED — ATOMIC LOCK ACQUIRED'
                      : claimResponse.status === 409
                        ? '409 CONFLICT — ALREADY CLAIMED BY ANOTHER NGO'
                        : claimResponse.status === 403
                          ? '403 FORBIDDEN — INVALID CLAIM LINK SIGNATURE'
                          : (claimResponse.data.message ??
                            claimResponse.data.error ??
                            'Claim rejected')}
                  </p>
                  {claimResponse.status === 200 && (
                    <p className="mt-1 font-mono text-[11px] text-[#14532D]">
                      Claimed by {claimResponse.data.batch?.claimedByNgoName ?? 'NGO'}
                      {claimResponse.data.batch?.claimedAt
                        ? ` · ${claimResponse.data.batch.claimedAt}`
                        : ''}
                    </p>
                  )}
                  {claimResponse.status === 403 && (
                    <p className="mt-1 font-mono text-[11px] text-rose-800">
                      {claimResponse.data.message ??
                        claimResponse.data.error ??
                        'Signature verification failed for this NGO link.'}
                    </p>
                  )}
                  {claimResponse.status === 409 && batch.claimedByNgoName && (
                    <p className="mt-1 font-mono text-[11px] text-rose-800">
                      Locked by: {batch.claimedByNgoName} · {batch.claimedAt ?? ''}
                    </p>
                  )}
                </div>
              )}

              {canClaim ? (
                ngos.length === 0 && !invitedNgoId ? (
                  <EmptyState
                    icon={Building2}
                    kicker="NO NGOS AVAILABLE"
                    title={`No NGOs registered for ${batch.city}`}
                    description="Register at least one partner NGO in the Host Console before claiming this batch."
                    action={
                      <Link
                        href="/host/ngos"
                        className={cn(
                          BRAND_PRIMARY_BTN_CLASS,
                          'inline-flex h-9 items-center px-4 font-mono text-xs',
                        )}
                      >
                        + Register NGO
                      </Link>
                    }
                    className="mt-6"
                  />
                ) : (
                  <form
                    onSubmit={handleClaim}
                    className="mt-6 flex flex-col gap-4 border border-[#E2EBE5] bg-[#FFFFFF] p-4 sm:p-5"
                  >
                    {invitedNgoId && (() => {
                      const invitedNgo = ngos.find((n) => n.ngoId === invitedNgoId);
                      return (
                        <div className="rounded-sm border border-[#14532D]/30 bg-[#F9FCFA] p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-sm bg-[#141815] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F9FCFA]">
                                INVITED NGO
                              </span>
                              {urlSig && (
                                <span className="inline-flex items-center gap-1 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14532D]">
                                  <ShieldCheck size={12} strokeWidth={1.75} />
                                  SIGNED LINK
                                </span>
                              )}
                            </div>
                            {!urlSig && ngos.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setAllowSwitchNgo((prev) => !prev)}
                                className="font-mono text-[11px] font-semibold text-[#526057] underline hover:text-[#141815]"
                              >
                                {allowSwitchNgo ? 'Lock to invited NGO' : 'Switch NGO'}
                              </button>
                            )}
                          </div>
                          <p className="mt-2 text-sm font-semibold text-[#141815]">
                            {invitedNgo?.name ?? invitedNgoId}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            {invitedNgo && <NgoTierBadge tier={invitedNgo.tier} />}
                            <span className="font-mono text-[11px] text-[#526057]">
                              ID: {invitedNgoId}
                            </span>
                            {invitedNgo?.contactPhone && (
                              <span className="font-mono text-[11px] text-[#526057]">
                                · {invitedNgo.contactPhone}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {(!invitedNgoId || (!urlSig && allowSwitchNgo)) && (
                      <div>
                        <label
                          htmlFor="ngo-select"
                          className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]"
                        >
                          Select Registered NGO ({batch.city})
                        </label>
                        <select
                          id="ngo-select"
                          value={effectiveNgoId}
                          onChange={(e) => setSelectedNgoId(e.target.value)}
                          required
                          className="mt-1.5 h-11 w-full rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-3 text-sm text-[#141815] outline-none focus:border-[#14532D]"
                        >
                          {ngos.map((ngo) => (
                            <option key={ngo.ngoId} value={ngo.ngoId}>
                              {ngo.name} ({ngo.tier})
                            </option>
                          ))}
                        </select>
                        {effectiveNgoId && (
                          <div className="mt-2.5 flex items-center gap-2">
                            {(() => {
                              const current = ngos.find((n) => n.ngoId === effectiveNgoId);
                              return current ? (
                                <>
                                  <NgoTierBadge tier={current.tier} />
                                  <span className="font-mono text-[11px] text-[#526057]">
                                    {current.contactPhone}
                                  </span>
                                </>
                              ) : null;
                            })()}
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="eta-input"
                        className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]"
                      >
                        Estimated Pickup ETA (minutes, optional)
                      </label>
                      <input
                        id="eta-input"
                        type="number"
                        min={1}
                        max={240}
                        value={pickupEtaMinutes}
                        onChange={(e) => setPickupEtaMinutes(e.target.value)}
                        className="mt-1.5 h-11 w-full rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-3 font-mono text-sm text-[#141815] outline-none focus:border-[#14532D]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || !effectiveNgoId}
                      className={cn(
                        BRAND_PRIMARY_BTN_CLASS,
                        'mt-2 inline-flex h-12 w-full items-center justify-center font-mono text-xs uppercase disabled:opacity-40',
                      )}
                    >
                      {submitting ? 'ACQUIRING ATOMIC DYNAMODB LOCK…' : 'Claim Surplus Pickup'}
                    </button>
                  </form>
                )
              ) : (
                <div className="mt-6 border border-[#E2EBE5] bg-[#FFFFFF] p-5">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#141815]">
                    <Lock size={14} strokeWidth={1.75} className="text-[#14532D]" />
                    <span>
                      {batch.status === 'CLAIMED'
                        ? `LOCKED & CLAIMED BY ${batch.claimedByNgoName ?? batch.claimedByNgoId}`
                        : 'PICKUP WINDOW EXPIRED — CLAIMING DISABLED'}
                    </span>
                  </div>
                  {batch.claimedAt && (
                    <p className="mt-1.5 font-mono text-[11px] text-[#526057]">
                      claimedAt: {batch.claimedAt}
                    </p>
                  )}
                </div>
              )}
            </div>

            {batch.executionArn && (
              <div className="mt-6 border border-[#E2EBE5] bg-[#FFFFFF] p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                  STEP FUNCTIONS EXECUTION ARN
                </p>
                <p className="mt-1 break-all font-mono text-[11px] text-[#141815]">
                  {batch.executionArn}
                </p>
              </div>
            )}
          </section>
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
