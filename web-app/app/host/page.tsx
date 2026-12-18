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
import { StatusBadge } from '@/components/status-badge';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { BatchGridSkeleton, KpiStripSkeleton } from '@/components/ui/skeletons';
import { getEvents, getNgos, getSurplusBatches } from '@/lib/api';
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
    <div className="w-full">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
            HOST CONSOLE / OVERVIEW
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
            Operations Summary
          </h1>
          <p className="mt-1 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
            Manage winter wedding events, registered NGOs, and live Step Functions rescue batches.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshData()}
          className={cn(
            BRAND_SECONDARY_BTN_CLASS,
            'inline-flex h-9 items-center gap-2 px-3.5 font-mono text-xs',
          )}
        >
          <RefreshCw size={13} strokeWidth={1.75} /> Refresh
        </button>
      </div>

      {/* KPI Strip */}
      {loading ? (
        <KpiStripSkeleton columns={4} className="border-x-0 border-t-0" />
      ) : (
        <div className="grid grid-cols-1 divide-y divide-[#E2EBE5] border-b border-[#E2EBE5] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-x xl:grid-cols-4 xl:divide-y-0">
          <div className="p-4 sm:p-5 lg:px-7">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#526057]">
              <span>Events</span>
              <CalendarDays size={14} strokeWidth={1.75} className="text-[#14532D]" />
            </div>
            <p className="mt-2 font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#141815]">
              {events.length}
            </p>
          </div>
          <div className="p-4 sm:p-5 lg:px-7">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#526057]">
              <span>Open Batches</span>
              <Package size={14} strokeWidth={1.75} className="text-[#14532D]" />
            </div>
            <p className="mt-2 font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#141815]">
              {batches.length}
            </p>
          </div>
          <div className="p-4 sm:p-5 lg:px-7">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#526057]">
              <span>Verified NGOs</span>
              <Building2 size={14} strokeWidth={1.75} className="text-[#14532D]" />
            </div>
            <p className="mt-2 font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#141815]">
              {ngos.length}
            </p>
          </div>
          <div className="p-4 sm:p-5 lg:px-7">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#526057]">
              <span>Open Surplus</span>
              <Utensils size={14} strokeWidth={1.75} className="text-[#14532D]" />
            </div>
            <p className="mt-2 font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#14532D]">
              {totalOpenKg} kg
            </p>
          </div>
        </div>
      )}

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <ErrorBanner message={error} onRetry={() => void refreshData()} className="mb-6" />
        )}

        <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4 lg:gap-6">
          <Link
            href="/host/events"
            className="flex items-center justify-between border border-[#E2EBE5] bg-[#FFFFFF] p-4 transition-colors hover:border-[#14532D] sm:p-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase text-[#14532D]">CRUD</p>
              <p className="mt-1 font-semibold text-[#141815]">Manage Events</p>
            </div>
            <ArrowRight size={16} strokeWidth={1.75} className="text-[#14532D]" />
          </Link>
          <Link
            href="/host/ngos"
            className="flex items-center justify-between border border-[#E2EBE5] bg-[#FFFFFF] p-4 transition-colors hover:border-[#14532D] sm:p-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase text-[#14532D]">DIRECTORY</p>
              <p className="mt-1 font-semibold text-[#141815]">Manage NGOs</p>
            </div>
            <ArrowRight size={16} strokeWidth={1.75} className="text-[#14532D]" />
          </Link>
          <Link
            href="/host/batches"
            className="flex items-center justify-between border border-[#E2EBE5] bg-[#FFFFFF] p-4 transition-colors hover:border-[#14532D] sm:p-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase text-[#14532D]">WORKFLOW</p>
              <p className="mt-1 font-semibold text-[#141815]">Surplus Batches</p>
            </div>
            <ArrowRight size={16} strokeWidth={1.75} className="text-[#14532D]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-2">
          <section className="border border-[#E2EBE5] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#E2EBE5] bg-[#EDF5F0] px-5 py-3.5">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
                WEDDING EVENTS
              </h2>
              <Link
                href="/host/events"
                className="font-mono text-xs font-semibold text-[#14532D] hover:underline"
              >
                All Events →
              </Link>
            </div>
            {loading ? (
              <div className="p-4">
                <BatchGridSkeleton count={1} className="md:grid-cols-1 lg:grid-cols-1" />
              </div>
            ) : events.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                kicker="NO EVENTS"
                title="No wedding events registered"
                description="Create your first winter wedding event to simulate headcount and trigger surplus pickup."
                action={
                  <Link
                    href="/host/events"
                    className={cn(
                      BRAND_PRIMARY_BTN_CLASS,
                      'inline-flex h-9 items-center px-4 font-mono text-xs',
                    )}
                  >
                    + Create Event
                  </Link>
                }
                className="border-0"
              />
            ) : (
              <div className="divide-y divide-[#E2EBE5]">
                {events.map((evt) => (
                  <div
                    key={evt.eventId}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#141815]">{evt.name}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#526057]">
                        <MapPin size={12} strokeWidth={1.75} className="text-[#14532D]" />
                        {evt.venue} · {evt.city}
                      </p>
                    </div>
                    <Link
                      href={`/host/${encodeURIComponent(evt.eventId)}`}
                      className={cn(
                        BRAND_PRIMARY_BTN_CLASS,
                        'shrink-0 px-3 py-1.5 text-center font-mono text-xs',
                      )}
                    >
                      Surplus Console →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="border border-[#E2EBE5] bg-[#FFFFFF]">
            <div className="flex items-center justify-between border-b border-[#E2EBE5] bg-[#EDF5F0] px-5 py-3.5">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
                OPEN SURPLUS BATCHES
              </h2>
              <Link
                href="/host/batches"
                className="font-mono text-xs font-semibold text-[#14532D] hover:underline"
              >
                All Batches →
              </Link>
            </div>
            {loading ? (
              <div className="p-4">
                <BatchGridSkeleton count={1} className="md:grid-cols-1 lg:grid-cols-1" />
              </div>
            ) : batches.length === 0 ? (
              <EmptyState
                icon={Package}
                kicker="NO OPEN BATCHES"
                title="No AVAILABLE or ESCALATED batches"
                description="Trigger surplus pickup from any active event console to dispatch SES & SNS alerts."
                className="border-0"
              />
            ) : (
              <div className="divide-y divide-[#E2EBE5]">
                {batches.map((batch) => (
                  <div
                    key={batch.batchId}
                    className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={batch.status} />
                        <span className="font-mono text-xs font-bold text-[#141815]">
                          {batch.totalKg} kg
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-[#141815]">
                        {batch.venue}
                      </p>
                    </div>
                    <Link
                      href={`/claim/${encodeURIComponent(batch.batchId)}`}
                      className={cn(
                        BRAND_SECONDARY_BTN_CLASS,
                        'shrink-0 px-3 py-1.5 text-center font-mono text-xs',
                      )}
                    >
                      Claim Portal →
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
          <KpiStripSkeleton columns={4} />
        </div>
      }
    >
      <HostOverviewContent />
    </Suspense>
  );
}
