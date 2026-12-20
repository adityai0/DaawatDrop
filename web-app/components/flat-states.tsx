'use client';

import type { LucideIcon } from 'lucide-react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function FlatEmptyState({
  icon: Icon,
  kicker,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  kicker: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-sm border border-[#E0E0E0] bg-[#FFFFFF] px-6 py-10 text-center sm:py-12',
        className,
      )}
    >
      <span className="grid size-10 place-items-center rounded-sm border border-[#D4D4D8] bg-[#FAFAFA] text-[#0A0A0A]">
        <Icon size={18} strokeWidth={1.6} />
      </span>
      <p className="mt-4 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
        {kicker}
      </p>
      <h3 className="mt-1.5 text-base font-semibold tracking-[0.015em] text-[#0A0A0A]">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-[#666666]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function FlatErrorBanner({
  message,
  onRetry,
  title = 'REQUEST FAILED',
  className,
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col justify-between gap-3 rounded-sm border border-rose-200 bg-rose-50/70 px-4 py-3.5 sm:flex-row sm:items-center',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <ShieldAlert size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-rose-700" />
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-900">
            {title}
          </p>
          <p className="mt-0.5 break-words font-mono text-xs text-rose-800">{message}</p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-rose-300 bg-white px-3.5 font-mono text-xs font-bold leading-none tracking-[0.05em] text-rose-950 whitespace-nowrap transition-colors hover:border-rose-400 hover:bg-rose-50"
        >
          <RefreshCw size={12} strokeWidth={1.75} className="shrink-0" />
          Retry
        </button>
      )}
    </div>
  );
}

export function FlatKpiSkeleton({
  columns = 4,
  className,
}: {
  columns?: 3 | 4;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading metrics"
      className={cn(
        'grid gap-3',
        columns === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4',
        className,
      )}
    >
      {Array.from({ length: columns }).map((_, idx) => (
        <div key={idx} className="rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
          <div className="h-3 w-20 animate-pulse rounded-sm bg-[#F0F0F0]" />
          <div className="mt-3 h-7 w-16 animate-pulse rounded-sm bg-[#F0F0F0]" />
        </div>
      ))}
    </div>
  );
}

export function FlatTableSkeleton({
  rows = 5,
  columns = 6,
  className,
}: {
  rows?: number;
  columns?: number;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading table"
      className={cn('overflow-x-auto rounded-sm border border-[#E0E0E0] bg-white', className)}
    >
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-[#E0E0E0] bg-[#FAFAFA]">
            {Array.from({ length: columns }).map((_, colIdx) => (
              <th key={colIdx} className="px-4 py-3">
                <div className="h-3 w-20 animate-pulse rounded-sm bg-[#EAEAEA]" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E5E5]">
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {Array.from({ length: columns }).map((__, colIdx) => (
                <td key={colIdx} className="px-4 py-4">
                  <div
                    className={cn(
                      'h-4 animate-pulse rounded-sm bg-[#F0F0F0]',
                      colIdx === 0 ? 'w-36' : colIdx === columns - 1 ? 'ml-auto w-24' : 'w-20',
                    )}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FlatBatchGridSkeleton({
  count = 3,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading surplus pickups"
      className={cn('grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3', className)}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-sm border border-[#E0E0E0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-24 animate-pulse rounded-sm bg-[#F0F0F0]" />
            <div className="h-4 w-24 animate-pulse rounded-sm bg-[#F0F0F0]" />
          </div>
          <div className="mt-4 h-5 w-48 animate-pulse rounded-sm bg-[#F0F0F0]" />
          <div className="mt-2 h-3 w-36 animate-pulse rounded-sm bg-[#F0F0F0]" />
          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-[#E5E5E5] pt-4">
            <div className="h-9 animate-pulse rounded-sm bg-[#F0F0F0]" />
            <div className="h-9 animate-pulse rounded-sm bg-[#F0F0F0]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FlatMapSkeleton({ className = 'h-[460px] w-full' }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading map"
      className={cn(
        'flex flex-col items-center justify-center rounded-sm border border-[#E0E0E0] bg-[#FAFAFA]',
        className,
      )}
    >
      <div className="h-3.5 w-40 animate-pulse rounded-sm bg-[#EAEAEA]" />
      <div className="mt-2 h-3 w-24 animate-pulse rounded-sm bg-[#EAEAEA]" />
    </div>
  );
}

export function FlatHostEventSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading event workspace" className="w-full">
      <div className="border-b border-[#E0E0E0] bg-[#FAFAFA] px-4 py-6 sm:px-6 lg:px-10">
        <div className="h-3 w-32 animate-pulse rounded-sm bg-[#EAEAEA]" />
        <div className="mt-3 h-8 w-72 animate-pulse rounded-sm bg-[#EAEAEA]" />
        <div className="mt-2 h-4 w-56 animate-pulse rounded-sm bg-[#EAEAEA]" />
      </div>
      <div className="px-4 py-6 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-6 rounded-sm border border-[#E0E0E0] bg-[#FAFAFA] p-5 sm:p-6 lg:col-span-5">
            <div className="h-5 w-40 animate-pulse rounded-sm bg-[#EAEAEA]" />
            <div className="h-8 w-full animate-pulse rounded-sm bg-[#EAEAEA]" />
            <div className="h-8 w-full animate-pulse rounded-sm bg-[#EAEAEA]" />
            <FlatKpiSkeleton columns={3} />
          </div>
          <div className="rounded-sm border border-[#E0E0E0] bg-white p-5 sm:p-6 lg:col-span-7">
            <FlatTableSkeleton rows={4} columns={5} className="border-0" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FlatClaimPortalSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading claim portal"
      className="w-full px-4 py-6 sm:px-6 lg:px-10 xl:px-16"
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-5 rounded-sm border border-[#E0E0E0] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="h-6 w-28 animate-pulse rounded-sm bg-[#F0F0F0]" />
            <div className="h-7 w-32 animate-pulse rounded-sm bg-[#F0F0F0]" />
          </div>
          <div className="h-7 w-64 animate-pulse rounded-sm bg-[#F0F0F0]" />
          <FlatMapSkeleton className="h-[260px] w-full" />
          <FlatTableSkeleton rows={4} columns={3} />
        </div>
        <div className="space-y-5 rounded-sm border border-[#E0E0E0] bg-[#FAFAFA] p-5 sm:p-6 lg:col-span-5">
          <div className="h-5 w-40 animate-pulse rounded-sm bg-[#EAEAEA]" />
          <div className="h-11 w-full animate-pulse rounded-sm bg-[#EAEAEA]" />
          <div className="h-11 w-full animate-pulse rounded-sm bg-[#EAEAEA]" />
          <div className="h-12 w-full animate-pulse rounded-sm bg-[#EAEAEA]" />
        </div>
      </div>
    </div>
  );
}
