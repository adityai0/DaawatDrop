'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Flame,
  MapPin,
  RotateCcw,
  Save,
  Send,
  Snowflake,
  Users,
} from 'lucide-react';
import { FlatErrorBanner, FlatHostEventSkeleton } from '@/components/flat-states';
import { StatusBadge } from '@/components/status-badge';
import {
  ApiError,
  cancelAndEscalateBatch,
  deliverBatch,
  getBatch,
  getEvent,
  triggerSurplus,
  updateHeadcount,
} from '@/lib/api';
import {
  calculateSuggestedSurplus,
  computeTotalsFromItems,
  getColdWeatherFactor,
} from '@/lib/portion-math';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import type { Event, SurplusBatch, SurplusItem } from '@/lib/types';
import { cn } from '@/lib/utils';

function HostEventDashboardContent() {
  const params = useParams<{ eventId?: string | string[] }>();
  const rawEventId = Array.isArray(params?.eventId) ? params.eventId[0] : params?.eventId;
  const eventId = rawEventId ? decodeURIComponent(rawEventId).trim() : '';

  const [event, setEvent] = useState<Event | null>(null);
  const [activeBatch, setActiveBatch] = useState<SurplusBatch | null>(null);
  const [actualHeadcount, setActualHeadcount] = useState<number>(0);
  const [tempC, setTempC] = useState<number>(10);
  const [itemOverrides, setItemOverrides] = useState<SurplusItem[] | null>(null);

  const [loading, setLoading] = useState<boolean>(Boolean(eventId));
  const [savingHeadcount, setSavingHeadcount] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [error, setError] = useState<string>('');
  const [saveBanner, setSaveBanner] = useState('');

  const reloadEvent = useCallback(async () => {
    if (!eventId) {
      setLoading(false);
      setError('Missing eventId route parameter.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await getEvent(eventId);
      const loaded = data?.event;
      if (!loaded) {
        throw new Error(`Event ${eventId} payload was empty.`);
      }
      setEvent({
        ...loaded,
        plannedItems: Array.isArray(loaded.plannedItems) ? loaded.plannedItems : [],
      });
      setActiveBatch(data.activeBatch ?? null);
      setActualHeadcount(loaded.actualHeadcount ?? loaded.expectedHeadcount ?? 0);
      setTempC(loaded.tempC ?? 12);
      setItemOverrides(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load event.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;

    getEvent(eventId)
      .then((data) => {
        if (cancelled) return;
        const loaded = data?.event;
        if (!loaded) {
          throw new Error(`Event ${eventId} payload was empty.`);
        }
        setEvent({
          ...loaded,
          plannedItems: Array.isArray(loaded.plannedItems) ? loaded.plannedItems : [],
        });
        setActiveBatch(data.activeBatch ?? null);
        setActualHeadcount(loaded.actualHeadcount ?? loaded.expectedHeadcount ?? 0);
        setTempC(loaded.tempC ?? 12);
        setItemOverrides(null);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load event.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  // Poll the active batch every 5 seconds while it is AVAILABLE, ESCALATED, or CLAIMED
  const pollBatchId = activeBatch?.batchId;
  const pollBatchStatus = activeBatch?.status;
  useEffect(() => {
    if (
      !pollBatchId ||
      (pollBatchStatus !== 'AVAILABLE' &&
        pollBatchStatus !== 'ESCALATED' &&
        pollBatchStatus !== 'CLAIMED')
    ) {
      return;
    }

    const interval = setInterval(() => {
      getBatch(pollBatchId)
        .then((latest) => {
          setActiveBatch(latest);
        })
        .catch(() => {
          // Keep current state if a transient poll fails
        });
    }, 5000);

    return () => clearInterval(interval);
  }, [pollBatchId, pollBatchStatus]);

  const plannedItems = useMemo(
    () => (Array.isArray(event?.plannedItems) ? event.plannedItems : []),
    [event],
  );
  const expectedHeadcount = event?.expectedHeadcount ?? 0;

  const formulaSuggestion = useMemo(() => {
    if (!event) return null;
    return calculateSuggestedSurplus(expectedHeadcount, actualHeadcount, plannedItems, tempC);
  }, [event, expectedHeadcount, actualHeadcount, plannedItems, tempC]);

  const editableItems = useMemo(
    () => itemOverrides ?? formulaSuggestion?.items ?? [],
    [itemOverrides, formulaSuggestion],
  );
  const manualOverrides = itemOverrides !== null;
  const activeTotals = useMemo(() => computeTotalsFromItems(editableItems), [editableItems]);
  const coldFactor = getColdWeatherFactor(tempC);
  const isColdEvening = tempC < 12;

  const batchStatus = activeBatch?.status ?? null;
  const canTriggerNewBatch = !batchStatus || batchStatus === 'EXPIRED';

  const handleSliderHeadcountChange = (next: number) => {
    setActualHeadcount(next);
    setItemOverrides(null);
  };

  const handleSliderTempChange = (next: number) => {
    setTempC(next);
    setItemOverrides(null);
  };

  const handleSurplusItemChange = (index: number, nextKg: number) => {
    const safeKg = Number.isFinite(nextKg) && nextKg >= 0 ? Number(nextKg.toFixed(1)) : 0;
    setItemOverrides(
      editableItems.map((item, idx) => (idx === index ? { ...item, surplusKg: safeKg } : item)),
    );
  };

  const handleResetFormula = () => {
    setItemOverrides(null);
  };

  const handleSaveHeadcount = async () => {
    if (!event) return;
    setSavingHeadcount(true);
    setError('');
    setSaveBanner('');
    try {
      const { event: updated } = await updateHeadcount(event.eventId, actualHeadcount, tempC);
      setEvent({
        ...updated,
        plannedItems: Array.isArray(updated.plannedItems) ? updated.plannedItems : plannedItems,
      });
      setSaveBanner(`Saved guest count (${actualHeadcount}) and temperature (${tempC}°C).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save headcount.');
    } finally {
      setSavingHeadcount(false);
    }
  };

  const handleTriggerSurplus = async () => {
    if (!event || !canTriggerNewBatch) return;
    setTriggering(true);
    setError('');
    setSaveBanner('');
    try {
      const batch = await triggerSurplus({
        eventId: event.eventId,
        items: editableItems,
        waitSeconds: 30,
      });
      setActiveBatch(batch);
      setEvent((prev) =>
        prev ? { ...prev, activeBatchId: batch.batchId, status: 'SURPLUS_ACTIVE' } : prev,
      );
      setSaveBanner('Surplus pickup triggered and partner NGOs notified.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('A surplus batch is already active or delivered for this event. Syncing state.');
        await reloadEvent();
      } else {
        setError(err instanceof Error ? err.message : 'Failed to trigger surplus pickup.');
      }
    } finally {
      setTriggering(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!activeBatch || activeBatch.status !== 'CLAIMED') return;
    setDelivering(true);
    setError('');
    setSaveBanner('');
    try {
      const updated = await deliverBatch(activeBatch.batchId);
      setActiveBatch(updated);
      setEvent((prev) => (prev ? { ...prev, status: 'DELIVERED' } : prev));
      setShowCancelConfirm(false);
      setSaveBanner('Delivery confirmed. This pickup is now complete.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm delivery.');
      await reloadEvent();
    } finally {
      setDelivering(false);
    }
  };

  const handleCancelAndEscalate = async () => {
    if (!activeBatch || activeBatch.status !== 'CLAIMED') return;
    setCancelling(true);
    setError('');
    setSaveBanner('');
    try {
      const result = await cancelAndEscalateBatch(activeBatch.batchId, cancelReason);
      setActiveBatch(result.batch);
      setShowCancelConfirm(false);
      setCancelReason('');
      setSaveBanner(
        result.notifiedCount > 0
          ? `Pickup released and escalated to ${result.notifiedCount} partner NGO${result.notifiedCount === 1 ? '' : 's'}.`
          : 'Pickup released and marked escalated. No additional eligible NGOs with verified emails remained.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel and escalate pickup.');
      await reloadEvent();
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return <FlatHostEventSkeleton />;
  }

  if (!event) {
    return (
      <div className="w-full bg-white px-4 py-8 sm:px-6 lg:px-10">
        <FlatErrorBanner
          title="EVENT NOT LOADED"
          message={error || (eventId ? `Event ${eventId} could not be found.` : 'Missing eventId.')}
          onRetry={eventId ? () => void reloadEvent() : undefined}
        />
        <Link
          href="/host/events"
          className="mt-4 inline-flex items-center gap-2 font-mono text-xs font-medium text-[#0A0A0A] hover:underline"
        >
          <ArrowLeft size={14} strokeWidth={1.6} /> Back to Events Directory
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full bg-white text-[#0A0A0A]">
      {/* Header Band */}
      <section className="border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
          <div>
            <Link
              href="/host/events"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[#525252] hover:text-[#0A0A0A]"
            >
              <ArrowLeft size={13} strokeWidth={1.6} /> Events Directory
            </Link>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="text-[clamp(1.65rem,3vw,2.75rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
                {event.name}
              </h1>
              {isColdEvening ? (
                <span className="inline-flex items-center gap-2 rounded-sm border border-[#16A34A]/35 bg-white px-3 py-1.5 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.12em] text-[#16A34A] whitespace-nowrap">
                  <Snowflake size={12} strokeWidth={1.6} className="shrink-0" />
                  1.1x COLD FACTOR
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-sm border border-[#D4D4D8] bg-white px-3 py-1.5 font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-[#525252] whitespace-nowrap">
                  <Flame size={12} strokeWidth={1.6} className="shrink-0" />
                  1.0x STANDARD FACTOR
                </span>
              )}
              {activeBatch && <StatusBadge status={activeBatch.status} />}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#525252]">
              <span className="inline-flex items-center gap-1 leading-none">
                <MapPin size={13} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
                {event.venue}, {event.city}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {canTriggerNewBatch && (
              <>
                <button
                  type="button"
                  onClick={handleSaveHeadcount}
                  disabled={savingHeadcount}
                  className={cn(
                    SECONDARY_BTN_CLASS,
                    'inline-flex h-10 items-center gap-2 px-4 font-mono text-xs uppercase disabled:opacity-50',
                  )}
                >
                  <Save size={14} strokeWidth={1.6} />
                  {savingHeadcount ? 'Saving...' : 'Save Headcount'}
                </button>
                <button
                  type="button"
                  onClick={handleTriggerSurplus}
                  disabled={triggering || activeTotals.totalKg <= 0}
                  className={cn(
                    PRIMARY_BTN_CLASS,
                    'inline-flex h-10 items-center gap-2 px-5 font-mono text-xs uppercase disabled:opacity-40',
                  )}
                >
                  <Send size={14} strokeWidth={1.6} />
                  {triggering ? 'Triggering...' : 'Trigger Surplus Pickup'}
                </button>
              </>
            )}

            {(batchStatus === 'AVAILABLE' || batchStatus === 'ESCALATED') && activeBatch && (
              <Link
                href={`/claim/${encodeURIComponent(activeBatch.batchId)}`}
                className={cn(PRIMARY_BTN_CLASS, 'h-10 px-5 font-mono text-xs uppercase')}
              >
                Open Claim Portal <ArrowRight size={14} strokeWidth={1.6} />
              </Link>
            )}

            {batchStatus === 'CLAIMED' && activeBatch && (
              <>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelivery()}
                  disabled={delivering || cancelling}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#15803D] bg-[#16A34A] px-5 font-mono text-xs font-bold uppercase leading-none tracking-[0.05em] text-white whitespace-nowrap transition-colors hover:bg-[#15803D] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 size={14} strokeWidth={1.75} className="shrink-0" />
                  {delivering ? 'Confirming...' : 'Confirm Delivery'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelConfirm((prev) => !prev)}
                  disabled={delivering || cancelling}
                  className={cn(
                    SECONDARY_BTN_CLASS,
                    'h-10 border-amber-600/40 px-4 font-mono text-xs uppercase text-[#B45309] hover:border-amber-600 hover:bg-amber-50 disabled:opacity-50',
                  )}
                >
                  <AlertTriangle size={14} strokeWidth={1.75} className="shrink-0" />
                  Cancel Pickup &amp; Escalate
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Band */}
      <section className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <FlatErrorBanner message={error} onRetry={() => void reloadEvent()} className="mb-6" />
        )}

        {saveBanner && (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-sm border border-[#16A34A]/35 bg-[#F0FDF4] px-4 py-3.5 font-mono text-xs text-[#14532D]"
          >
            <Check size={15} strokeWidth={1.75} className="shrink-0 text-[#16A34A]" />
            {saveBanner}
          </div>
        )}

        {/* Active / Lifecycle Status Banner */}
        {activeBatch && (batchStatus === 'AVAILABLE' || batchStatus === 'ESCALATED') && (
          <section className="mb-8 rounded-sm border border-[#E0E0E0] bg-white p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={activeBatch.status} />
                  <span className="font-mono text-xs uppercase tracking-[0.08em] text-[#525252]">
                    {activeBatch.status === 'ESCALATED'
                      ? `Escalation #${activeBatch.escalationCount}`
                      : 'Awaiting NGO claim'}
                  </span>
                </div>
                <h2 className="mt-2.5 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                  {activeBatch.status === 'ESCALATED'
                    ? 'Pickup escalated to backup partner NGOs'
                    : 'Partner NGOs have been alerted for pickup'}
                </h2>
                <p className="mt-1 text-sm text-[#525252]">
                  {activeBatch.totalKg} kg ({activeBatch.estimatedServings} estimated meals) ready
                  at {activeBatch.venue}. Duplicate triggers are locked while this batch is open.
                </p>
              </div>
              <Link
                href={`/claim/${encodeURIComponent(activeBatch.batchId)}`}
                className={cn(SECONDARY_BTN_CLASS, 'h-9 shrink-0 px-4 font-mono text-xs uppercase')}
              >
                View Claim Portal <ArrowRight size={13} strokeWidth={1.6} />
              </Link>
            </div>
          </section>
        )}

        {activeBatch && batchStatus === 'CLAIMED' && (
          <section className="mb-8 rounded-sm border border-[#0A0A0A]/20 bg-white p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status="CLAIMED" />
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#525252]">
                    <span className="size-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                    Live sync 5s
                  </span>
                </div>
                <h2 className="mt-2.5 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                  Pickup claimed by {activeBatch.claimedByNgoName ?? 'Verified NGO'}
                </h2>
                <p className="mt-1 text-sm text-[#525252]">
                  {activeBatch.totalKg} kg ({activeBatch.estimatedServings} estimated meals)
                  {activeBatch.claimedAt
                    ? ` · claimed at ${new Date(activeBatch.claimedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                  . Confirm once food is handed over, or cancel and escalate if they cannot arrive.
                </p>
              </div>

              <Link
                href={`/claim/${encodeURIComponent(activeBatch.batchId)}`}
                className={cn(SECONDARY_BTN_CLASS, 'h-9 shrink-0 px-4 font-mono text-xs uppercase')}
              >
                View Claim Receipt
              </Link>
            </div>

            {showCancelConfirm && (
              <div className="mt-5 rounded-sm border border-amber-600/35 bg-amber-50/70 p-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#92400E]">
                  Confirm Release &amp; Escalation
                </p>
                <p className="mt-1 text-sm text-[#78350F]">
                  This releases {activeBatch.claimedByNgoName ?? 'the current NGO'}, blocks them
                  from reclaiming this batch, notifies the next eligible NGOs, and restarts
                  escalation.
                </p>
                <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Optional reason (e.g., Volunteer delayed)"
                    maxLength={240}
                    className="h-9 flex-1 rounded-sm border border-amber-600/35 bg-white px-3 text-sm text-[#0A0A0A] outline-none focus:border-[#B45309]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCancelAndEscalate()}
                      disabled={cancelling}
                      className="inline-flex h-9 cursor-pointer items-center justify-center rounded-sm border border-[#B45309] bg-[#D97706] px-4 font-mono text-xs font-bold uppercase leading-none tracking-[0.04em] text-white whitespace-nowrap transition-colors hover:bg-[#B45309] disabled:opacity-50"
                    >
                      {cancelling ? 'Escalating...' : 'Confirm Cancel & Escalate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCancelConfirm(false);
                        setCancelReason('');
                      }}
                      disabled={cancelling}
                      className={cn(SECONDARY_BTN_CLASS, 'h-9 px-3 font-mono text-xs')}
                    >
                      Keep Pickup
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {activeBatch && batchStatus === 'DELIVERED' && (
          <section className="mb-8 rounded-sm border border-[#15803D]/35 bg-[#F0FDF4] p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status="DELIVERED" />
                  <span className="font-mono text-xs text-[#15803D]">RESCUE COMPLETED</span>
                </div>
                <h2 className="mt-2.5 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                  Surplus delivered to {activeBatch.claimedByNgoName ?? 'partner NGO'}
                </h2>
                <p className="mt-1 text-sm text-[#14532D]">
                  {activeBatch.totalKg} kg ({activeBatch.estimatedServings} estimated meals) handed
                  over
                  {activeBatch.deliveredAt
                    ? ` on ${new Date(activeBatch.deliveredAt).toLocaleString()}`
                    : ''}
                  .
                </p>
              </div>
              <Link
                href={`/claim/${encodeURIComponent(activeBatch.batchId)}`}
                className={cn(SECONDARY_BTN_CLASS, 'h-9 shrink-0 px-4 font-mono text-xs uppercase')}
              >
                View Receipt
              </Link>
            </div>
          </section>
        )}

        {activeBatch && batchStatus === 'EXPIRED' && (
          <section className="mb-8 rounded-sm border border-[#EAEAEA] bg-[#FAFAFA] p-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status="EXPIRED" />
              <span className="text-sm text-[#525252]">
                Previous pickup batch expired unclaimed. Adjust quantities above if food is still
                safe to share, then trigger a new pickup.
              </span>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="flex flex-col justify-between rounded-sm border border-[#E0E0E0] bg-[#FAFAFA] p-5 sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
                <div>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                    01 / ATTENDANCE &amp; WEATHER
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                    Turnout &amp; Winter Temp
                  </h2>
                </div>
                <Users size={18} strokeWidth={1.6} className="text-[#525252]" />
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="headcount-slider" className="text-sm font-medium text-[#0A0A0A]">
                    Actual Guest Headcount
                  </label>
                  <span className="font-mono text-sm font-semibold text-[#16A34A]">
                    {actualHeadcount} / {expectedHeadcount}
                  </span>
                </div>
                <input
                  id="headcount-slider"
                  type="range"
                  min={0}
                  max={Math.max(1, expectedHeadcount)}
                  step={5}
                  disabled={!canTriggerNewBatch}
                  value={Math.min(actualHeadcount, Math.max(1, expectedHeadcount))}
                  onChange={(e) => handleSliderHeadcountChange(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="flex justify-between font-mono text-[10px] uppercase text-[#666666]">
                  <span>0 guests</span>
                  <span>{Math.round(expectedHeadcount / 2)}</span>
                  <span>{expectedHeadcount} expected</span>
                </div>
              </div>

              <div className="mt-7 space-y-3 border-t border-[#EAEAEA] pt-6">
                <div className="flex items-center justify-between">
                  <label htmlFor="temp-slider" className="text-sm font-medium text-[#0A0A0A]">
                    Outdoor Winter Temperature
                  </label>
                  <span
                    className={cn(
                      'font-mono text-sm font-semibold',
                      isColdEvening ? 'text-[#16A34A]' : 'text-[#0A0A0A]',
                    )}
                  >
                    {tempC}°C
                  </span>
                </div>
                <input
                  id="temp-slider"
                  type="range"
                  min={4}
                  max={24}
                  step={1}
                  disabled={!canTriggerNewBatch}
                  value={tempC}
                  onChange={(e) => handleSliderTempChange(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <div className="flex justify-between font-mono text-[10px] uppercase text-[#666666]">
                  <span>4°C (Cold)</span>
                  <span className="font-medium text-[#16A34A]">12°C threshold</span>
                  <span>24°C</span>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-2.5">
              <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-3.5 sm:p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#666666]">
                  Factor
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#0A0A0A]">
                  {coldFactor.toFixed(1)}x
                </p>
              </div>
              <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-3.5 sm:p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#666666]">
                  Surplus
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#16A34A]">
                  {activeTotals.totalKg} kg
                </p>
              </div>
              <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-3.5 sm:p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#666666]">
                  Meals
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-[#0A0A0A]">
                  {activeTotals.estimatedServings}
                </p>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-sm border border-[#E0E0E0] bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] px-4 py-4 sm:px-6">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                  02 / DISH BREAKDOWN
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                  Prepared Weight vs. Rescue Surplus
                </h2>
              </div>
              {manualOverrides && canTriggerNewBatch && (
                <button
                  type="button"
                  onClick={handleResetFormula}
                  className={cn(
                    SECONDARY_BTN_CLASS,
                    'inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs',
                  )}
                >
                  <RotateCcw size={12} strokeWidth={1.6} /> Reset to formula
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-[0.14em] text-[#525252]">
                    <th className="px-4 py-3 sm:px-6">Dish</th>
                    <th className="px-3 py-3">Diet</th>
                    <th className="px-3 py-3 text-right">Prepared</th>
                    <th className="px-4 py-3 text-right sm:px-6">Surplus (kg)</th>
                    <th className="px-4 py-3 text-right sm:px-6">Meals</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEAEA]">
                  {plannedItems.map((planned, idx) => {
                    const surplusItem = editableItems[idx] ?? {
                      name: planned.name,
                      surplusKg: 0,
                      isVeg: planned.isVeg,
                    };
                    const itemMeals = Math.floor(surplusItem.surplusKg / 0.35);
                    return (
                      <tr key={`${planned.name}-${idx}`} className="hover:bg-[#FAFAFA]">
                        <td className="px-4 py-3.5 font-medium text-[#0A0A0A] sm:px-6">
                          {planned.name}
                        </td>
                        <td className="px-3 py-3.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-sm border px-2.5 py-1.5 font-mono text-[10px] font-medium leading-none tracking-[0.12em] uppercase whitespace-nowrap',
                              planned.isVeg
                                ? 'border-[#16A34A]/35 bg-white text-[#16A34A]'
                                : 'border-amber-600/35 bg-white text-amber-700',
                            )}
                          >
                            {planned.isVeg ? 'VEG' : 'NON-VEG'}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-[#525252]">
                          {Number(planned.preparedKg ?? 0).toFixed(1)} kg
                        </td>
                        <td className="px-4 py-3.5 text-right sm:px-6">
                          <input
                            aria-label={`${planned.name} surplus kg`}
                            type="number"
                            min={0}
                            step={0.5}
                            disabled={!canTriggerNewBatch}
                            value={surplusItem.surplusKg}
                            onChange={(e) => handleSurplusItemChange(idx, Number(e.target.value))}
                            className="h-9 w-24 rounded-sm border border-[#D4D4D8] bg-white px-2.5 text-right font-mono text-sm font-semibold text-[#0A0A0A] outline-none focus:border-[#2563EB] disabled:cursor-not-allowed disabled:bg-[#FAFAFA] disabled:text-[#525252]"
                          />
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-[#525252] sm:px-6">
                          {itemMeals}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#EAEAEA] bg-[#FAFAFA] font-mono text-xs">
                    <td colSpan={3} className="px-4 py-3.5 font-medium text-[#525252] sm:px-6">
                      TOTAL RESCUE PAYLOAD (0.35 KG / MEAL)
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#16A34A] sm:px-6">
                      {activeTotals.totalKg} kg
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#0A0A0A] sm:px-6">
                      {activeTotals.estimatedServings} meals
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}

export default function HostEventDashboardPage() {
  return (
    <Suspense fallback={<FlatHostEventSkeleton />}>
      <HostEventDashboardContent />
    </Suspense>
  );
}
