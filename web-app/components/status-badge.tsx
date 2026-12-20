import { cn } from '@/lib/utils';
import type { NgoTier, SurplusBatchStatus } from '@/lib/types';

export const STATUS_STYLES: Record<
  SurplusBatchStatus,
  { badge: string; dot: string; label: string; hex: string }
> = {
  AVAILABLE: {
    badge: 'border-[#16A34A]/35 bg-white text-[#16A34A]',
    dot: 'bg-[#16A34A] animate-pulse',
    label: 'AVAILABLE',
    hex: '#16A34A',
  },
  ESCALATED: {
    badge: 'border-amber-600/35 bg-white text-amber-700',
    dot: 'bg-amber-600 animate-pulse',
    label: 'ESCALATED',
    hex: '#D97706',
  },
  CLAIMED: {
    badge: 'border-[#0A0A0A] bg-[#0A0A0A] text-white',
    dot: 'bg-white',
    label: 'CLAIMED',
    hex: '#0A0A0A',
  },
  DELIVERED: {
    badge: 'border-[#15803D]/35 bg-[#F0FDF4] text-[#15803D]',
    dot: 'bg-[#15803D]',
    label: 'DELIVERED',
    hex: '#15803D',
  },
  EXPIRED: {
    badge: 'border-rose-600/35 bg-white text-rose-700',
    dot: 'bg-rose-600',
    label: 'EXPIRED',
    hex: '#E11D48',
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
        'inline-flex shrink-0 items-center gap-2 rounded-sm border px-3 py-1.5 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.12em] whitespace-nowrap',
        style.badge,
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', style.dot)} />
      {style.label}
    </span>
  );
}

export function NgoTierBadge({ tier }: { tier: NgoTier }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-sm border px-2.5 py-1.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.12em] whitespace-nowrap',
        tier === 'PRIMARY'
          ? 'border-[#16A34A]/35 bg-white text-[#16A34A]'
          : 'border-[#D4D4D8] bg-[#FAFAFA] text-[#525252]',
      )}
    >
      {tier}
    </span>
  );
}
