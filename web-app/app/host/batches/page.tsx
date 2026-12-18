'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowRight, MapPin, Package, RefreshCw, Utensils } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { TableSkeleton } from '@/components/ui/skeletons';
import { getSurplusBatches } from '@/lib/api';
import type { SurplusBatch, SurplusBatchStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STATUS_OPTIONS: SurplusBatchStatus[] = ['AVAILABLE', 'ESCALATED', 'CLAIMED', 'EXPIRED'];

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
    <div className="w-full">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
            03 / SURPLUS BATCHES
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
            Step Functions Rescue Batches
          </h1>
          <p className="mt-1 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
            Track live escalation counts, atomic claim locks, and execution ARNs by status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 py-1.5">
            <MapPin size={13} strokeWidth={1.75} className="text-[#14532D]" />
            <input
              aria-label="Filter city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-24 bg-transparent font-mono text-xs text-[#141815] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadBatches(city, status)}
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-3 font-mono text-xs',
            )}
          >
            <RefreshCw size={13} strokeWidth={1.75} /> Refresh
          </button>
        </div>
      </div>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mb-6 inline-flex flex-wrap divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setStatus(opt)}
              className={cn(
                'px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors',
                status === opt
                  ? 'bg-[#14532D] text-[#F9FCFA]'
                  : 'bg-[#FFFFFF] text-[#526057] hover:bg-[#EDF5F0] hover:text-[#141815]',
              )}
            >
              {opt}
            </button>
          ))}
        </div>

        {error && (
          <ErrorBanner
            message={error}
            onRetry={() => void loadBatches(city, status)}
            className="mb-5"
          />
        )}

        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : batches.length === 0 ? (
          <EmptyState
            icon={Package}
            kicker={`GSI1 · CITY#${city.toUpperCase()}#${status}`}
            title={`No ${status.toLowerCase()} batches in ${city}`}
            description="No surplus batches match this status filter. Trigger pickup from an event console or change status."
            action={
              <Link
                href="/host/events"
                className={cn(
                  BRAND_PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center px-4 font-mono text-xs',
                )}
              >
                Open Events Directory →
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto border border-[#E2EBE5] bg-[#FFFFFF]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2EBE5] bg-[#EDF5F0] font-mono text-[11px] uppercase tracking-wider text-[#526057]">
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Payload</th>
                  <th className="px-4 py-3">Escalations</th>
                  <th className="px-4 py-3">Claimed By</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EBE5]">
                {batches.map((batch) => (
                  <tr key={batch.batchId} className="hover:bg-[#F9FCFA]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#141815]">{batch.venue}</p>
                      <p className="font-mono text-[11px] text-[#526057]">{batch.batchId}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={batch.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      <span className="font-bold text-[#14532D]">{batch.totalKg} kg</span>
                      <span className="mx-1.5 text-[#526057]">·</span>
                      <span className="inline-flex items-center gap-1 text-[#141815]">
                        <Utensils size={11} strokeWidth={1.75} /> {batch.estimatedServings} meals
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#526057]">
                      #{batch.escalationCount}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#141815]">
                      {batch.claimedByNgoName ?? '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/claim/${encodeURIComponent(batch.batchId)}`}
                          className={cn(
                            BRAND_PRIMARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          Claim Portal <ArrowRight size={11} strokeWidth={1.75} />
                        </Link>
                        <Link
                          href={`/host/${encodeURIComponent(batch.eventId)}`}
                          className={cn(
                            BRAND_SECONDARY_BTN_CLASS,
                            'inline-flex h-8 items-center px-2.5 font-mono text-[11px]',
                          )}
                        >
                          Host Event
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
          <TableSkeleton rows={5} columns={6} />
        </div>
      }
    >
      <HostBatchesContent />
    </Suspense>
  );
}
