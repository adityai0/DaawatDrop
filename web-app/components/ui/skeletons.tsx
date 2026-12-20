import { cn } from '@/lib/utils';

export function KpiStripSkeleton({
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
        'grid divide-x divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#EDF5F0] sm:divide-y-0',
        columns === 3 ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4',
        className,
      )}
    >
      {Array.from({ length: columns }).map((_, idx) => (
        <div key={idx} className="p-4 sm:p-5">
          <div className="h-3 w-20 animate-pulse bg-[#E2EBE5]" />
          <div className="mt-3 h-7 w-16 animate-pulse bg-[#E2EBE5]" />
          <div className="mt-2 h-2.5 w-24 animate-pulse bg-[#E2EBE5]" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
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
      className={cn('overflow-x-auto border border-[#E2EBE5] bg-[#FFFFFF]', className)}
    >
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-[#E2EBE5] bg-[#EDF5F0]">
            {Array.from({ length: columns }).map((_, colIdx) => (
              <th key={colIdx} className="px-4 py-3">
                <div className="h-3 w-20 animate-pulse bg-[#E2EBE5]" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2EBE5]">
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {Array.from({ length: columns }).map((__, colIdx) => (
                <td key={colIdx} className="px-4 py-4">
                  <div
                    className={cn(
                      'h-4 animate-pulse bg-[#E2EBE5]',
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

export function BatchGridSkeleton({
  count = 3,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading surplus batches"
      className={cn(
        'grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6',
        className,
      )}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="border border-[#E2EBE5] bg-[#FFFFFF] p-4 sm:p-5 lg:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-24 animate-pulse bg-[#E2EBE5]" />
            <div className="h-4 w-28 animate-pulse bg-[#E2EBE5]" />
          </div>
          <div className="mt-4 h-5 w-48 animate-pulse bg-[#E2EBE5]" />
          <div className="mt-2 h-3 w-36 animate-pulse bg-[#E2EBE5]" />
          <div className="mt-6 grid grid-cols-2 gap-2 border-t border-[#E2EBE5] pt-4">
            <div className="h-9 animate-pulse bg-[#E2EBE5]" />
            <div className="h-9 animate-pulse bg-[#E2EBE5]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function MapSkeleton({ className = 'h-[400px] w-full' }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading map"
      className={cn(
        'flex flex-col items-center justify-center border border-[#E2EBE5] bg-[#EDF5F0]',
        className,
      )}
    >
      <div className="h-4 w-44 animate-pulse bg-[#E2EBE5]" />
      <div className="mt-2 h-3 w-28 animate-pulse bg-[#E2EBE5]" />
    </div>
  );
}

export function HostEventSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading host event workspace" className="w-full">
      <div className="border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-6 sm:px-6 lg:px-10">
        <div className="h-3 w-32 animate-pulse bg-[#E2EBE5]" />
        <div className="mt-3 h-8 w-72 animate-pulse bg-[#E2EBE5]" />
        <div className="mt-2 h-4 w-56 animate-pulse bg-[#E2EBE5]" />
      </div>
      <div className="px-4 py-6 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="space-y-6 bg-[#EDF5F0] p-5 sm:p-6 lg:col-span-5">
            <div className="h-5 w-40 animate-pulse bg-[#E2EBE5]" />
            <div className="h-8 w-full animate-pulse bg-[#E2EBE5]" />
            <div className="h-8 w-full animate-pulse bg-[#E2EBE5]" />
            <KpiStripSkeleton columns={3} />
          </div>
          <div className="bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-7">
            <TableSkeleton rows={4} columns={5} className="border-0" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ClaimPortalSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading claim portal"
      className="w-full px-4 py-6 sm:px-6 lg:px-10 xl:px-14"
    >
      <div className="grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="space-y-5 p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="h-6 w-28 animate-pulse bg-[#E2EBE5]" />
            <div className="h-7 w-32 animate-pulse bg-[#E2EBE5]" />
          </div>
          <div className="h-7 w-64 animate-pulse bg-[#E2EBE5]" />
          <MapSkeleton className="h-[260px] w-full" />
          <TableSkeleton rows={4} columns={3} />
        </div>
        <div className="space-y-5 bg-[#EDF5F0] p-5 sm:p-6 lg:col-span-5">
          <div className="h-5 w-40 animate-pulse bg-[#E2EBE5]" />
          <div className="h-11 w-full animate-pulse bg-[#E2EBE5]" />
          <div className="h-11 w-full animate-pulse bg-[#E2EBE5]" />
          <div className="h-12 w-full animate-pulse bg-[#E2EBE5]" />
        </div>
      </div>
    </div>
  );
}
