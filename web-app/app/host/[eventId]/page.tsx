'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Flame,
  MapPin,
  RotateCcw,
  Save,
  Send,
  Snowflake,
  Users,
} from 'lucide-react';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/error-banner';
import { HostEventSkeleton } from '@/components/ui/skeletons';
import { getEvent, triggerSurplus, updateHeadcount } from '@/lib/api';
import {
  calculateSuggestedSurplus,
  computeTotalsFromItems,
  getColdWeatherFactor,
} from '@/lib/portion-math';
import type { Event, SurplusBatch, SurplusItem } from '@/lib/types';
import { cn } from '@/lib/utils';

function HostEventDashboardContent() {
  const params = useParams<{ eventId?: string | string[] }>();
  const rawEventId = Array.isArray(params?.eventId) ? params.eventId[0] : params?.eventId;
  const eventId = rawEventId ? decodeURIComponent(rawEventId).trim() : '';

  const [event, setEvent] = useState<Event | null>(null);
  const [actualHeadcount, setActualHeadcount] = useState<number>(0);
  const [tempC, setTempC] = useState<number>(10);
  const [itemOverrides, setItemOverrides] = useState<SurplusItem[] | null>(null);

  const [loading, setLoading] = useState<boolean>(Boolean(eventId));
  const [savingHeadcount, setSavingHeadcount] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState<string>('');
  const [saveBanner, setSaveBanner] = useState('');
  const [triggeredBatch, setTriggeredBatch] = useState<SurplusBatch | null>(null);
  const [copiedArn, setCopiedArn] = useState(false);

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
      setSaveBanner(
        `200 OK · Saved actualHeadcount=${actualHeadcount}, tempC=${tempC}°C to DynamoDB`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save headcount.');
    } finally {
      setSavingHeadcount(false);
    }
  };

  const handleTriggerSurplus = async () => {
    if (!event) return;
    setTriggering(true);
    setError('');
    try {
      const batch = await triggerSurplus({
        eventId: event.eventId,
        items: editableItems,
        waitSeconds: 30,
      });
      setTriggeredBatch(batch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to trigger surplus pickup.');
    } finally {
      setTriggering(false);
    }
  };

  const handleCopyArn = async () => {
    if (!triggeredBatch?.executionArn) return;
    await navigator.clipboard.writeText(triggeredBatch.executionArn);
    setCopiedArn(true);
    setTimeout(() => setCopiedArn(false), 2000);
  };

  if (loading) {
    return <HostEventSkeleton />;
  }

  if (!event) {
    return (
      <div className="w-full px-4 py-8 sm:px-6 lg:px-10">
        <ErrorBanner
          title="EVENT NOT LOADED"
          message={error || (eventId ? `Event ${eventId} could not be found.` : 'Missing eventId.')}
          onRetry={eventId ? () => void reloadEvent() : undefined}
        />
        <Link
          href="/host/events"
          className="mt-4 inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#14532D] hover:underline"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> Back to Events Directory
        </Link>
      </div>
    );
  }

  const hasCoords =
    event.location &&
    typeof event.location.lat === 'number' &&
    typeof event.location.lng === 'number';

  return (
    <div className="w-full bg-[#F9FCFA] text-[#141815]">
      {/* Header Band */}
      <section className="border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
          <div>
            <Link
              href="/host/events"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#526057] hover:text-[#14532D]"
            >
              <ArrowLeft size={13} strokeWidth={1.75} /> Events Directory
            </Link>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="text-[clamp(1.65rem,3vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
                {event.name}
              </h1>
              {isColdEvening ? (
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                  <Snowflake size={12} strokeWidth={1.75} />
                  1.1x COLD FACTOR
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 py-1 font-mono text-xs uppercase tracking-wider text-[#526057]">
                  <Flame size={12} strokeWidth={1.75} />
                  1.0x STANDARD FACTOR
                </span>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#526057]">
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} strokeWidth={1.75} className="text-[#14532D]" />
                {event.venue}, {event.city}
              </span>
              {hasCoords && (
                <span className="font-mono text-[#526057]">
                  ({event.location.lat.toFixed(4)}, {event.location.lng.toFixed(4)})
                </span>
              )}
              <span className="rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2 py-0.5 font-mono text-[11px] text-[#141815]">
                {event.eventId}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveHeadcount}
              disabled={savingHeadcount}
              className={cn(
                BRAND_SECONDARY_BTN_CLASS,
                'inline-flex h-10 items-center gap-2 px-4 font-mono text-xs uppercase disabled:opacity-50',
              )}
            >
              <Save size={14} strokeWidth={1.75} className="text-[#14532D]" />
              {savingHeadcount ? 'Saving…' : 'Save Headcount'}
            </button>
            <button
              type="button"
              onClick={handleTriggerSurplus}
              disabled={triggering || activeTotals.totalKg <= 0}
              className={cn(
                BRAND_PRIMARY_BTN_CLASS,
                'inline-flex h-10 items-center gap-2 px-5 font-mono text-xs uppercase disabled:opacity-40',
              )}
            >
              <Send size={14} strokeWidth={1.75} />
              {triggering ? 'Triggering…' : 'Trigger Surplus Pickup'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Band */}
      <section className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <ErrorBanner message={error} onRetry={() => void reloadEvent()} className="mb-6" />
        )}

        {saveBanner && (
          <div
            role="status"
            className="mb-6 flex items-center gap-2.5 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-4 py-3 font-mono text-xs text-[#14532D]"
          >
            <Check size={15} strokeWidth={1.75} className="text-[#14532D]" />
            {saveBanner}
          </div>
        )}

        {triggeredBatch && (
          <section className="mb-8 rounded-sm border border-[#14532D]/30 bg-[#EAF4EC]/75 p-4 sm:p-5 lg:p-7">
            <div className="flex flex-col justify-between gap-4 border-b border-[#14532D]/20 pb-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-sm bg-[#14532D] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F9FCFA]">
                    201 CREATED
                  </span>
                  <span className="font-mono text-xs font-medium text-[#14532D]">
                    STEP FUNCTIONS RESCUE STARTED · 30s WAIT WINDOW
                  </span>
                </div>
                <h2 className="mt-2.5 text-lg font-semibold tracking-tight text-[#141815]">
                  Surplus batch dispatched to verified NGOs in {triggeredBatch.city}
                </h2>
              </div>

              <Link
                href={`/claim/${encodeURIComponent(triggeredBatch.batchId)}`}
                className={cn(
                  BRAND_PRIMARY_BTN_CLASS,
                  'inline-flex h-10 items-center justify-center gap-2 px-4 font-mono text-xs uppercase',
                )}
              >
                Open Claim Portal <ArrowRight size={14} strokeWidth={1.75} />
              </Link>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="border border-[#E2EBE5] bg-[#FFFFFF] p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                  batchId
                </p>
                <p className="mt-1 break-all font-mono text-xs font-semibold text-[#141815]">
                  {triggeredBatch.batchId}
                </p>
              </div>
              <div className="border border-[#E2EBE5] bg-[#FFFFFF] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                    executionArn
                  </p>
                  {triggeredBatch.executionArn && (
                    <button
                      type="button"
                      onClick={handleCopyArn}
                      className={cn(
                        BRAND_SECONDARY_BTN_CLASS,
                        'inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px]',
                      )}
                    >
                      {copiedArn ? (
                        <Check size={11} strokeWidth={1.75} className="text-[#14532D]" />
                      ) : (
                        <Copy size={11} strokeWidth={1.75} />
                      )}
                      {copiedArn ? 'COPIED' : 'COPY'}
                    </button>
                  )}
                </div>
                <p className="mt-1 break-all font-mono text-xs text-[#141815]">
                  {triggeredBatch.executionArn || 'No executionArn returned'}
                </p>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <section className="flex flex-col justify-between bg-[#EDF5F0] p-4 sm:p-5 lg:col-span-5 lg:p-7">
            <div>
              <div className="flex items-center justify-between border-b border-[#E2EBE5] pb-3">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
                    01 / TELEMETRY CONTROLS
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#141815]">
                    Turnout &amp; Winter Temp
                  </h2>
                </div>
                <Users size={18} strokeWidth={1.75} className="text-[#526057]" />
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="headcount-slider" className="text-sm font-semibold text-[#141815]">
                    Actual Guest Headcount
                  </label>
                  <span className="font-mono text-sm font-bold text-[#14532D]">
                    {actualHeadcount} / {expectedHeadcount}
                  </span>
                </div>
                <input
                  id="headcount-slider"
                  type="range"
                  min={0}
                  max={Math.max(1, expectedHeadcount)}
                  step={5}
                  value={Math.min(actualHeadcount, Math.max(1, expectedHeadcount))}
                  onChange={(e) => handleSliderHeadcountChange(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#14532D]"
                />
                <div className="flex justify-between font-mono text-[10px] uppercase text-[#526057]">
                  <span>0 guests</span>
                  <span>{Math.round(expectedHeadcount / 2)}</span>
                  <span>{expectedHeadcount} expected</span>
                </div>
              </div>

              <div className="mt-7 space-y-3 border-t border-[#E2EBE5] pt-6">
                <div className="flex items-center justify-between">
                  <label htmlFor="temp-slider" className="text-sm font-semibold text-[#141815]">
                    Outdoor Winter Temperature
                  </label>
                  <span
                    className={cn(
                      'font-mono text-sm font-bold',
                      isColdEvening ? 'text-[#14532D]' : 'text-[#141815]',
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
                  value={tempC}
                  onChange={(e) => handleSliderTempChange(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#14532D]"
                />
                <div className="flex justify-between font-mono text-[10px] uppercase text-[#526057]">
                  <span>4°C (Cold)</span>
                  <span className="font-semibold text-[#14532D]">12°C threshold</span>
                  <span>24°C</span>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-3 divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]">
              <div className="p-3.5 sm:p-4">
                <p className="font-mono text-[10px] uppercase text-[#526057]">Factor</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#141815]">
                  {coldFactor.toFixed(1)}x
                </p>
              </div>
              <div className="p-3.5 sm:p-4">
                <p className="font-mono text-[10px] uppercase text-[#526057]">Surplus</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#14532D]">
                  {activeTotals.totalKg} kg
                </p>
              </div>
              <div className="p-3.5 sm:p-4">
                <p className="font-mono text-[10px] uppercase text-[#526057]">Meals</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#141815]">
                  {activeTotals.estimatedServings}
                </p>
              </div>
            </div>
          </section>

          <section className="bg-[#FFFFFF] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2EBE5] px-4 py-4 sm:px-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
                  02 / DISH BREAKDOWN
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#141815]">
                  Prepared Weight vs. Rescue Surplus
                </h2>
              </div>
              {manualOverrides && (
                <button
                  type="button"
                  onClick={handleResetFormula}
                  className={cn(
                    BRAND_SECONDARY_BTN_CLASS,
                    'inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs',
                  )}
                >
                  <RotateCcw size={12} strokeWidth={1.75} /> Reset to formula
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2EBE5] bg-[#EDF5F0] font-mono text-[11px] uppercase tracking-wider text-[#526057]">
                    <th className="px-4 py-3 sm:px-6">Dish</th>
                    <th className="px-3 py-3">Diet</th>
                    <th className="px-3 py-3 text-right">Prepared</th>
                    <th className="px-4 py-3 text-right sm:px-6">Surplus (kg)</th>
                    <th className="px-4 py-3 text-right sm:px-6">Meals</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2EBE5]">
                  {plannedItems.map((planned, idx) => {
                    const surplusItem = editableItems[idx] ?? {
                      name: planned.name,
                      surplusKg: 0,
                      isVeg: planned.isVeg,
                    };
                    const itemMeals = Math.floor(surplusItem.surplusKg / 0.35);
                    return (
                      <tr key={`${planned.name}-${idx}`} className="hover:bg-[#F9FCFA]">
                        <td className="px-4 py-3.5 font-semibold text-[#141815] sm:px-6">
                          {planned.name}
                        </td>
                        <td className="px-3 py-3.5">
                          <span
                            className={cn(
                              'rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase',
                              planned.isVeg
                                ? 'border-[#14532D]/25 bg-[#EAF4EC] text-[#14532D]'
                                : 'border-amber-700/25 bg-amber-50 text-amber-800',
                            )}
                          >
                            {planned.isVeg ? 'VEG' : 'NON-VEG'}
                          </span>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-[#526057]">
                          {Number(planned.preparedKg ?? 0).toFixed(1)} kg
                        </td>
                        <td className="px-4 py-3.5 text-right sm:px-6">
                          <input
                            aria-label={`${planned.name} surplus kg`}
                            type="number"
                            min={0}
                            step={0.5}
                            value={surplusItem.surplusKg}
                            onChange={(e) => handleSurplusItemChange(idx, Number(e.target.value))}
                            className="h-9 w-24 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 text-right font-mono text-sm font-bold text-[#141815] outline-none focus:border-[#14532D]"
                          />
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-[#526057] sm:px-6">
                          {itemMeals}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#E2EBE5] bg-[#EDF5F0] font-mono text-xs">
                    <td colSpan={3} className="px-4 py-3.5 font-semibold text-[#526057] sm:px-6">
                      TOTAL RESCUE PAYLOAD (0.35 KG / MEAL)
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#14532D] sm:px-6">
                      {activeTotals.totalKg} kg
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold text-[#141815] sm:px-6">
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
    <Suspense fallback={<HostEventSkeleton />}>
      <HostEventDashboardContent />
    </Suspense>
  );
}
