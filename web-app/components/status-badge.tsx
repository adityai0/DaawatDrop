import { cn } from '@/lib/utils';
import type { NgoTier, SurplusBatchStatus } from '@/lib/types';

export const STATUS_STYLES: Record<
  SurplusBatchStatus,
  { badge: string; dot: string; label: string; hex: string }
> = {
  AVAILABLE: {
    badge: 'border-[#14532D]/25 bg-[#EAF4EC] text-[#14532D]',
    dot: 'bg-[#14532D] animate-pulse',
    label: 'AVAILABLE',
    hex: '#14532D',
  },
  ESCALATED: {
    badge: 'border-amber-700/25 bg-amber-50 text-amber-800',
    dot: 'bg-amber-700 animate-pulse',
    label: 'ESCALATED',
    hex: '#B45309',
  },
  CLAIMED: {
    badge: 'border-[#141815]/20 bg-[#141815] text-[#F9FCFA]',
    dot: 'bg-[#F9FCFA]',
    label: 'CLAIMED',
    hex: '#141815',
  },
  EXPIRED: {
    badge: 'border-rose-700/25 bg-rose-50 text-rose-800',
    dot: 'bg-rose-700',
    label: 'EXPIRED',
    hex: '#BE123C',
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: SurplusBatchStatus;
  className?: string;
}) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider',
        style.badge,
        className,
      )}
    >
      <span className={cn('size-1.5', style.dot)} />
      {style.label}
    </span>
  );
}

export function NgoTierBadge({ tier }: { tier: NgoTier }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
        tier === 'PRIMARY'
          ? 'border-[#14532D]/25 bg-[#EAF4EC] text-[#14532D]'
          : 'border-[#E2EBE5] bg-[#EDF5F0] text-[#526057]',
      )}
    >
      {tier}
    </span>
  );
}
