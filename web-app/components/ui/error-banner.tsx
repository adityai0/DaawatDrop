'use client';

import { RefreshCw, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ErrorBanner({
  message,
  onRetry,
  title = 'API REQUEST FAILED',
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
        'flex flex-col justify-between gap-3 rounded-sm border border-rose-700/25 bg-rose-50 px-4 py-3.5 sm:flex-row sm:items-center',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <ShieldAlert size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-rose-800" />
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-900">
            {title}
          </p>
          <p className="mt-0.5 font-mono text-xs text-rose-800">{message}</p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border border-rose-700/30 bg-[#FFFFFF] px-3 font-mono text-xs font-medium text-rose-900 shadow-sm transition-colors hover:bg-rose-100"
        >
          <RefreshCw size={12} strokeWidth={1.75} />
          Retry
        </button>
      )}
    </div>
  );
}
