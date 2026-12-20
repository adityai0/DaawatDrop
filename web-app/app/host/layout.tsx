'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AppSidebar } from '@/components/app-sidebar';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SECONDARY_BTN_CLASS } from '@/lib/styles';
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
    <span className="truncate font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#525252]">
      HOST CONSOLE <span className="text-[#999999]">/</span>{' '}
      <span className="font-semibold text-[#0A0A0A]">{section}</span>
    </span>
  );
}

export default function HostLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <TooltipProvider>
      <SidebarProvider className="min-h-svh w-full bg-white text-[#0A0A0A]">
        <AppSidebar />
        <SidebarInset className="min-w-0 flex-1 bg-white">
          <div className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-[#E0E0E0] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-2.5">
              <SidebarTrigger className="rounded-sm border border-[#D4D4D8] bg-white text-[#0A0A0A] shadow-none hover:border-[#A1A1AA] hover:bg-[#FAFAFA]" />
              <span className="h-4 w-px bg-[#E0E0E0]" aria-hidden="true" />
              <Suspense
                fallback={
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#525252]">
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
                SECONDARY_BTN_CLASS,
                'h-8 shrink-0 px-3.5 font-mono text-[11px] tracking-[0.06em]',
              )}
            >
              Back to Site
              <ArrowUpRight size={13} strokeWidth={1.6} />
            </Link>
          </div>

          <div className="w-full flex-1">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
