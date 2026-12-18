'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AppSidebar } from '@/components/app-sidebar';
import { BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

function HostBreadcrumb() {
  const pathname = usePathname();
  let section = 'OVERVIEW';

  if (pathname.startsWith('/host/events')) {
    section = 'EVENTS DIRECTORY';
  } else if (pathname.startsWith('/host/ngos')) {
    section = 'NGOS DIRECTORY';
  } else if (pathname.startsWith('/host/batches')) {
    section = 'SURPLUS BATCHES';
  } else if (pathname.startsWith('/host/')) {
    section = 'EVENT SURPLUS CONSOLE';
  }

  return (
    <span className="truncate font-mono text-xs font-medium uppercase tracking-wider text-[#526057]">
      HOST CONSOLE <span className="text-[#14532D]">/</span>{' '}
      <span className="font-semibold text-[#141815]">{section}</span>
    </span>
  );
}

export default function HostLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <SidebarProvider className="min-h-[calc(100vh-3.5rem)] w-full bg-[#F9FCFA] text-[#141815]">
      <AppSidebar />
      <SidebarInset className="min-w-0 flex-1 bg-[#F9FCFA]">
        <div className="sticky top-14 z-30 flex h-12 items-center justify-between gap-3 border-b border-[#E2EBE5] bg-[#F9FCFA]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-2.5">
            <SidebarTrigger className="rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] text-[#141815] shadow-sm hover:bg-[#EDF5F0] hover:text-[#14532D]" />
            <span className="h-4 w-px bg-[#E2EBE5]" aria-hidden="true" />
            <Suspense
              fallback={
                <span className="font-mono text-xs uppercase tracking-wider text-[#526057]">
                  HOST CONSOLE
                </span>
              }
            >
              <HostBreadcrumb />
            </Suspense>
          </div>

          <Link
            href="/"
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-8 shrink-0 items-center gap-1.5 px-3 font-mono text-[11px]',
            )}
          >
            Landing Page
            <ArrowUpRight size={13} strokeWidth={1.75} />
          </Link>
        </div>

        <div className="w-full flex-1">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
