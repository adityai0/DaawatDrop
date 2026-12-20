'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowRight, MapPin, Package, RefreshCw, Utensils } from 'lucide-react';
import { FlatEmptyState, FlatErrorBanner, FlatTableSkeleton } from '@/components/flat-states';
import { StatusBadge } from '@/components/status-badge';
import { getSurplusBatches } from '@/lib/api';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import type { SurplusBatch, SurplusBatchStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STATUS_OPTIONS: SurplusBatchStatus[] = [
  'AVAILABLE',
  'ESCALATED',
  'CLAIMED',
  'DELIVERED',
  'EXPIRED',
];

function HostBatchesContent() {
  const [city, setCity] = useState('Jabalpur');
  const [status, setStatus] = useState<SurplusBatchStatus>('AVAILABLE');
  const [batches, setBatches] = useState<SurplusBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBatches = useCallback(
    async (selectedCity: string, selectedStatus: SurplusBatchStatus) => {
      setLoading(true);
      setError('');
      try {
        const items = await getSurplusBatches(selectedCity, selectedStatus);
        setBatches(items);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load surplus batches.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    getSurplusBatches(city, status)
      .then((items) => {
        if (cancelled) return;
        setBatches(items);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load surplus batches.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city, status]);

  return (
    <div className="w-full bg-white text-[#0A0A0A]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
            03 / SURPLUS BATCHES
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
            Rescue Batches
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#525252]">
            Track escalation counts and confirmed pickups by status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex h-9 items-center gap-1.5 rounded-sm border border-[#D4D4D8] bg-white px-2.5">
            <MapPin size={13} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
            <input
              aria-label="Filter city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-24 bg-transparent font-mono text-xs text-[#0A0A0A] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadBatches(city, status)}
            className={cn(
              SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-3 font-mono text-xs',
            )}
          >
            <RefreshCw size={13} strokeWidth={1.6} /> Refresh
          </button>
        </div>
      </div>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mb-6 inline-flex flex-wrap divide-x divide-[#D4D4D8] overflow-hidden rounded-sm border border-[#D4D4D8] bg-white">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setStatus(opt)}
              className={cn(
                'cursor-pointer px-4 py-2.5 font-mono text-xs uppercase leading-none tracking-[0.12em] whitespace-nowrap transition-colors',
                status === opt
                  ? 'bg-[#2563EB] font-bold text-white'
                  : 'bg-white font-semibold text-[#525252] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]',
              )}
            >
              {opt}
            </button>
          ))}
        </div>

        {error && (
          <FlatErrorBanner
            message={error}
            onRetry={() => void loadBatches(city, status)}
            className="mb-5"
          />
        )}

        {loading ? (
          <FlatTableSkeleton rows={5} columns={6} />
        ) : batches.length === 0 ? (
          <FlatEmptyState
            icon={Package}
            kicker={`${city.toUpperCase()} / ${status}`}
            title={`No ${status.toLowerCase()} batches in ${city}`}
            description="No surplus batches match this status filter. Trigger pickup from an event console or change status."
            action={
              <Link
                href="/host/events"
                className={cn(
                  PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center px-4 font-mono text-xs',
                )}
              >
                Open Events Directory
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-sm border border-[#E0E0E0] bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-[0.14em] text-[#525252]">
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payload</th>
                  <th className="px-4 py-3">Escalations</th>
                  <th className="px-4 py-3">Claimed By</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {batches.map((batch) => (
                  <tr key={batch.batchId} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0A0A0A]">{batch.venue}</p>
                      <p className="text-xs text-[#666666]">{batch.city}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={batch.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                      <span className="font-semibold text-[#16A34A]">{batch.totalKg} kg</span>
                      <span className="mx-1.5 text-[#999999]">/</span>
                      <span className="inline-flex items-center gap-1 leading-none text-[#0A0A0A]">
                        <Utensils size={11} strokeWidth={1.6} className="shrink-0" />{' '}
                        {batch.estimatedServings} meals
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#525252]">
                      #{batch.escalationCount}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#0A0A0A]">
                      {batch.claimedByNgoName ?? '-'}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/claim/${encodeURIComponent(batch.batchId)}`}
                          className={cn(
                            PRIMARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          Claim Portal <ArrowRight size={11} strokeWidth={1.6} />
                        </Link>
                        <Link
                          href={`/host/${encodeURIComponent(batch.eventId)}`}
                          className={cn(
                            SECONDARY_BTN_CLASS,
                            'inline-flex h-8 items-center px-2.5 font-mono text-[11px]',
                          )}
                        >
                          Manage Event
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function HostBatchesPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 py-6 sm:px-6 lg:px-10">
          <FlatTableSkeleton rows={5} columns={6} />
        </div>
      }
    >
      <HostBatchesContent />
    </Suspense>
  );
}
