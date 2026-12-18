'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowRight, MapPin, Package, RefreshCw, Utensils } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { BatchGridSkeleton } from '@/components/ui/skeletons';
import { getSurplusBatches } from '@/lib/api';
import type { SurplusBatch, SurplusBatchStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STATUS_OPTIONS: SurplusBatchStatus[] = ['AVAILABLE', 'ESCALATED', 'CLAIMED', 'EXPIRED'];

function ClaimFeedContent() {
  const [city, setCity] = useState('Jabalpur');
  const [status, setStatus] = useState<SurplusBatchStatus>('AVAILABLE');
  const [batches, setBatches] = useState<SurplusBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFeed = useCallback(async (selectedCity: string, selectedStatus: SurplusBatchStatus) => {
    setLoading(true);
    setError('');
    try {
      const items = await getSurplusBatches(selectedCity, selectedStatus);
      setBatches(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load surplus feed.');
    } finally {
      setLoading(false);
    }
  }, []);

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
        setError(err instanceof Error ? err.message : 'Failed to load surplus feed.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city, status]);

  return (
    <main className="w-full bg-[#F9FCFA] text-[#141815]">
      <section className="w-full border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
              NGO CLAIM PORTAL
            </span>
            <h1 className="mt-2 text-[clamp(1.75rem,3.5vw,3rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
              Active Surplus Rescue Pickups
            </h1>
            <p className="mt-1.5 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
              Open any batch to view the venue pin, countdown timer, and claim atomically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-3 py-1.5">
              <MapPin size={14} strokeWidth={1.75} className="text-[#14532D]" />
              <input
                aria-label="City filter"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-24 bg-transparent font-mono text-xs text-[#141815] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadFeed(city, status)}
              className={cn(
                BRAND_SECONDARY_BTN_CLASS,
                'inline-flex h-9 items-center gap-1.5 px-3 font-mono text-xs',
              )}
            >
              <RefreshCw size={13} strokeWidth={1.75} /> Refresh
            </button>
          </div>
        </div>
      </section>

      <section className="w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
        <div className="mb-6 inline-flex flex-wrap divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={cn(
                'px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors',
                status === option
                  ? 'bg-[#14532D] text-[#F9FCFA]'
                  : 'bg-[#FFFFFF] text-[#526057] hover:bg-[#EDF5F0] hover:text-[#141815]',
              )}
            >
              {option}
            </button>
          ))}
        </div>

        {error && (
          <ErrorBanner
            message={error}
            onRetry={() => void loadFeed(city, status)}
            className="mb-6"
          />
        )}

        {loading ? (
          <BatchGridSkeleton count={3} />
        ) : batches.length === 0 ? (
          <EmptyState
            icon={Package}
            kicker={`GSI1 · CITY#${city.toUpperCase()}#${status}`}
            title={`No ${status.toLowerCase()} batches in ${city}`}
            description="No surplus batches match this status yet. Trigger a pickup from an event console or change filters."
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
          <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
            {batches.map((batch) => (
              <article
                key={batch.batchId}
                className="flex flex-col justify-between border border-[#E2EBE5] bg-[#FFFFFF] p-4 sm:p-5 lg:p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={batch.status} />
                    <span className="font-mono text-xs text-[#526057]">{batch.city}</span>
                  </div>
                  <h2 className="mt-3 text-lg font-semibold tracking-tight text-[#141815]">
                    {batch.venue}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-[#526057]">{batch.batchId}</p>
                  <div className="mt-4 flex items-center justify-between border-y border-[#E2EBE5] py-3 font-mono text-xs">
                    <span className="font-bold text-[#14532D]">{batch.totalKg} kg</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#141815]">
                      <Utensils size={12} strokeWidth={1.75} /> {batch.estimatedServings} meals
                    </span>
                  </div>
                </div>

                <Link
                  href={`/claim/${encodeURIComponent(batch.batchId)}`}
                  className={cn(
                    BRAND_PRIMARY_BTN_CLASS,
                    'mt-4 inline-flex h-10 items-center justify-center gap-2 px-4 font-mono text-xs uppercase',
                  )}
                >
                  Open Claim Portal <ArrowRight size={14} strokeWidth={1.75} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function ClaimIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-14">
          <BatchGridSkeleton count={3} />
        </div>
      }
    >
      <ClaimFeedContent />
    </Suspense>
  );
}
