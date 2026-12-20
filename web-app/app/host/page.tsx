'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  MapPin,
  Package,
  RefreshCw,
  Utensils,
} from 'lucide-react';
import {
  FlatBatchGridSkeleton,
  FlatEmptyState,
  FlatErrorBanner,
  FlatKpiSkeleton,
} from '@/components/flat-states';
import { StatusBadge } from '@/components/status-badge';
import { getEvents, getNgos, getSurplusBatches } from '@/lib/api';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import type { Event, NGO, SurplusBatch } from '@/lib/types';
import { cn } from '@/lib/utils';

function HostOverviewContent() {
  const [events, setEvents] = useState<Event[]>([]);
  const [ngos, setNgos] = useState<NGO[]>([]);
  const [batches, setBatches] = useState<SurplusBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evts, ngoList, available, escalated] = await Promise.all([
        getEvents(),
        getNgos('Jabalpur'),
        getSurplusBatches('Jabalpur', 'AVAILABLE'),
        getSurplusBatches('Jabalpur', 'ESCALATED'),
      ]);
      setEvents(evts);
      setNgos(ngoList);
      setBatches([...available, ...escalated]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load overview metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getEvents(),
      getNgos('Jabalpur'),
      getSurplusBatches('Jabalpur', 'AVAILABLE'),
      getSurplusBatches('Jabalpur', 'ESCALATED'),
    ])
      .then(([evts, ngoList, available, escalated]) => {
        if (cancelled) return;
        setEvents(evts);
        setNgos(ngoList);
        setBatches([...available, ...escalated]);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load overview metrics.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const totalOpenKg = useMemo(
    () => Number(batches.reduce((sum, b) => sum + b.totalKg, 0).toFixed(1)),
    [batches],
  );

  return (
    <div className="w-full bg-white text-[#0A0A0A]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
            HOST CONSOLE / OVERVIEW
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
            Operations Summary
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#525252]">
            Manage events, partner NGOs, and live surplus pickups across Jabalpur.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshData()}
          className={cn(
            SECONDARY_BTN_CLASS,
            'inline-flex h-9 items-center gap-2 px-3.5 font-mono text-xs',
          )}
        >
          <RefreshCw size={13} strokeWidth={1.6} /> Refresh
        </button>
      </div>

      {/* KPI Strip */}
      {loading ? (
        <FlatKpiSkeleton columns={4} className="border-x-0 border-t-0" />
      ) : (
        <div className="grid grid-cols-1 gap-3 border-b border-[#EAEAEA] bg-white p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-4 lg:px-10">
          <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase leading-none tracking-[0.16em] text-[#525252]">
              <span>Events</span>
              <CalendarDays size={14} strokeWidth={1.6} className="shrink-0 text-[#0A0A0A]" />
            </div>
            <p className="mt-2.5 font-mono text-[clamp(1.5rem,2.4vw,2.25rem)] font-semibold leading-none text-[#0A0A0A]">
              {events.length}
            </p>
          </div>
          <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase leading-none tracking-[0.16em] text-[#525252]">
              <span>Open Batches</span>
              <Package size={14} strokeWidth={1.6} className="shrink-0 text-[#0A0A0A]" />
            </div>
            <p className="mt-2.5 font-mono text-[clamp(1.5rem,2.4vw,2.25rem)] font-semibold leading-none text-[#0A0A0A]">
              {batches.length}
            </p>
          </div>
          <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase leading-none tracking-[0.16em] text-[#525252]">
              <span>Verified NGOs</span>
              <Building2 size={14} strokeWidth={1.6} className="shrink-0 text-[#0A0A0A]" />
            </div>
            <p className="mt-2.5 font-mono text-[clamp(1.5rem,2.4vw,2.25rem)] font-semibold leading-none text-[#0A0A0A]">
              {ngos.length}
            </p>
          </div>
          <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase leading-none tracking-[0.16em] text-[#525252]">
              <span>Open Surplus</span>
              <Utensils size={14} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
            </div>
            <p className="mt-2.5 font-mono text-[clamp(1.5rem,2.4vw,2.25rem)] font-semibold leading-none text-[#16A34A]">
              {totalOpenKg} kg
            </p>
          </div>
        </div>
      )}

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <FlatErrorBanner message={error} onRetry={() => void refreshData()} className="mb-6" />
        )}

        <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            href="/host/events"
            className="flex items-center justify-between rounded-sm border border-[#E0E0E0] bg-white p-5 transition-colors hover:border-[#A1A1AA] hover:bg-[#FAFAFA]"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#666666]">
                DIRECTORY
              </p>
              <p className="mt-1 font-semibold tracking-[0.015em] text-[#0A0A0A]">Manage Events</p>
            </div>
            <ArrowRight size={16} strokeWidth={1.6} className="shrink-0 text-[#2563EB]" />
          </Link>
          <Link
            href="/host/ngos"
            className="flex items-center justify-between rounded-sm border border-[#E0E0E0] bg-white p-5 transition-colors hover:border-[#A1A1AA] hover:bg-[#FAFAFA]"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#666666]">
                PARTNERS
              </p>
              <p className="mt-1 font-semibold tracking-[0.015em] text-[#0A0A0A]">Manage NGOs</p>
            </div>
            <ArrowRight size={16} strokeWidth={1.6} className="shrink-0 text-[#2563EB]" />
          </Link>
          <Link
            href="/host/batches"
            className="flex items-center justify-between rounded-sm border border-[#E0E0E0] bg-white p-5 transition-colors hover:border-[#A1A1AA] hover:bg-[#FAFAFA]"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#666666]">
                PICKUPS
              </p>
              <p className="mt-1 font-semibold tracking-[0.015em] text-[#0A0A0A]">
                Surplus Batches
              </p>
            </div>
            <ArrowRight size={16} strokeWidth={1.6} className="shrink-0 text-[#2563EB]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <section className="overflow-hidden rounded-sm border border-[#E0E0E0] bg-white">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-3.5">
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#0A0A0A]">
                EVENTS
              </h2>
              <Link
                href="/host/events"
                className="font-mono text-xs text-[#525252] hover:text-[#0A0A0A] hover:underline"
              >
                All Events
              </Link>
            </div>
            {loading ? (
              <div className="p-4">
                <FlatBatchGridSkeleton count={1} className="md:grid-cols-1 lg:grid-cols-1" />
              </div>
            ) : events.length === 0 ? (
              <FlatEmptyState
                icon={CalendarDays}
                kicker="NO EVENTS"
                title="No events registered"
                description="Create your first event to log guest turnout and share surplus meals."
                action={
                  <Link
                    href="/host/events"
                    className={cn(
                      PRIMARY_BTN_CLASS,
                      'inline-flex h-9 items-center px-4 font-mono text-xs',
                    )}
                  >
                    + New Event
                  </Link>
                }
                className="border-0"
              />
            ) : (
              <div className="divide-y divide-[#EAEAEA]">
                {events.map((evt) => (
                  <div
                    key={evt.eventId}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#0A0A0A]">{evt.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#525252]">
                        <MapPin size={12} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
                        {evt.venue}, {evt.city}
                      </p>
                    </div>
                    <Link
                      href={`/host/${encodeURIComponent(evt.eventId)}`}
                      className={cn(PRIMARY_BTN_CLASS, 'h-8 shrink-0 px-3 font-mono text-xs')}
                    >
                      Manage Event
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-sm border border-[#E0E0E0] bg-white">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-3.5">
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#0A0A0A]">
                OPEN SURPLUS BATCHES
              </h2>
              <Link
                href="/host/batches"
                className="font-mono text-xs text-[#525252] hover:text-[#0A0A0A] hover:underline"
              >
                All Batches
              </Link>
            </div>
            {loading ? (
              <div className="p-4">
                <FlatBatchGridSkeleton count={1} className="md:grid-cols-1 lg:grid-cols-1" />
              </div>
            ) : batches.length === 0 ? (
              <FlatEmptyState
                icon={Package}
                kicker="NO OPEN BATCHES"
                title="No available or escalated batches"
                description="Trigger surplus pickup from any event console to alert partner NGOs."
                className="border-0"
              />
            ) : (
              <div className="divide-y divide-[#EAEAEA]">
                {batches.map((batch) => (
                  <div
                    key={batch.batchId}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={batch.status} />
                        <span className="font-mono text-xs font-semibold text-[#0A0A0A]">
                          {batch.totalKg} kg
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-[#0A0A0A]">
                        {batch.venue}
                      </p>
                    </div>
                    <Link
                      href={`/claim/${encodeURIComponent(batch.batchId)}`}
                      className={cn(SECONDARY_BTN_CLASS, 'h-8 shrink-0 px-3 font-mono text-xs')}
                    >
                      Claim Portal
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function HostOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 py-6 sm:px-6 lg:px-10">
          <FlatKpiSkeleton columns={4} />
        </div>
      }
    >
      <HostOverviewContent />
    </Suspense>
  );
}
