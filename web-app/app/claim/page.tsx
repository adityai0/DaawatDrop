'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, MapPin, Package, RefreshCw, Utensils } from 'lucide-react';
import { FlatBatchGridSkeleton, FlatEmptyState, FlatErrorBanner } from '@/components/flat-states';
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
    <main className="min-h-screen w-full bg-white text-[#0A0A0A]">
      <div className="flex h-14 items-center justify-between border-b border-[#EAEAEA] bg-white px-4 sm:px-6 lg:px-10 xl:px-16">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/dd_logo.png"
            alt="DaawatDrop"
            width={2048}
            height={2048}
            className="h-6 w-6 object-contain"
          />
          <span className="text-sm font-semibold tracking-[0.04em] text-[#0A0A0A]">DaawatDrop</span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.08em] text-[#525252] hover:text-[#0A0A0A]"
        >
          <ArrowLeft size={13} strokeWidth={1.6} /> Back to Site
        </Link>
      </div>

      <section className="w-full border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-8 sm:px-6 lg:px-10 xl:px-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
              NGO CLAIM PORTAL
            </span>
            <h1 className="mt-2 text-[clamp(1.75rem,3.4vw,2.75rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
              Active Surplus Pickups
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#525252]">
              Open any batch to view the venue pin, countdown timer, and confirm pickup.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-9 items-center gap-2 rounded-sm border border-[#D4D4D8] bg-white px-3">
              <MapPin size={14} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
              <input
                aria-label="City filter"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-24 bg-transparent font-mono text-xs text-[#0A0A0A] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadFeed(city, status)}
              className={cn(
                SECONDARY_BTN_CLASS,
                'inline-flex h-9 items-center gap-1.5 px-3 font-mono text-xs',
              )}
            >
              <RefreshCw size={13} strokeWidth={1.6} /> Refresh
            </button>
          </div>
        </div>
      </section>

      <section className="w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-16">
        <div className="mb-6 inline-flex flex-wrap divide-x divide-[#D4D4D8] overflow-hidden rounded-sm border border-[#D4D4D8] bg-white">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatus(option)}
              className={cn(
                'cursor-pointer px-4 py-2.5 font-mono text-xs uppercase leading-none tracking-[0.12em] whitespace-nowrap transition-colors',
                status === option
                  ? 'bg-[#2563EB] font-bold text-white'
                  : 'bg-white font-semibold text-[#525252] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]',
              )}
            >
              {option}
            </button>
          ))}
        </div>

        {error && (
          <FlatErrorBanner
            message={error}
            onRetry={() => void loadFeed(city, status)}
            className="mb-6"
          />
        )}

        {loading ? (
          <FlatBatchGridSkeleton count={3} />
        ) : batches.length === 0 ? (
          <FlatEmptyState
            icon={Package}
            kicker={`${city.toUpperCase()} / ${status}`}
            title={`No ${status.toLowerCase()} batches in ${city}`}
            description="No surplus pickups match this status yet. Check back shortly or switch status filters."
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {batches.map((batch) => (
              <article
                key={batch.batchId}
                className="flex min-w-0 flex-col justify-between rounded-sm border border-[#E0E0E0] bg-white p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={batch.status} />
                    <span className="font-mono text-xs text-[#666666]">{batch.city}</span>
                  </div>
                  <h2 className="mt-4 break-words text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                    {batch.venue}
                  </h2>
                  <p className="mt-1 text-xs text-[#666666]">
                    Pickup by{' '}
                    {new Date(batch.pickupWindowEnd).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-y border-[#EAEAEA] py-3 font-mono text-xs">
                    <span className="font-semibold text-[#16A34A]">{batch.totalKg} kg</span>
                    <span className="inline-flex items-center gap-1 font-medium leading-none text-[#0A0A0A]">
                      <Utensils size={12} strokeWidth={1.6} className="shrink-0" />{' '}
                      {batch.estimatedServings} meals
                    </span>
                  </div>
                </div>

                <Link
                  href={`/claim/${encodeURIComponent(batch.batchId)}`}
                  className={cn(
                    PRIMARY_BTN_CLASS,
                    'mt-4 h-10 w-full px-4 font-mono text-xs uppercase',
                  )}
                >
                  Open Claim Portal <ArrowRight size={14} strokeWidth={1.6} />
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
        <div className="w-full px-4 py-8 sm:px-6 lg:px-10 xl:px-16">
          <FlatBatchGridSkeleton count={3} />
        </div>
      }
    >
      <ClaimFeedContent />
    </Suspense>
  );
}
