import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon: LucideIcon;
  kicker: string;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  kicker,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center border border-[#E2EBE5] bg-[#FFFFFF] px-6 py-10 text-center sm:py-12',
        className,
      )}
    >
      <span className="grid size-10 place-items-center rounded-sm border border-[#E2EBE5] bg-[#EDF5F0] text-[#14532D]">
        <Icon size={18} strokeWidth={1.75} />
      </span>
      <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
        {kicker}
      </p>
      <h3 className="mt-1.5 text-base font-semibold tracking-tight text-[#141815]">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-[#526057]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
