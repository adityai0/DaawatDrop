'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ExternalLink,
  LayoutDashboard,
  PackageCheck,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

const HOST_NAV_ITEMS = [
  {
    href: '/host',
    label: 'Overview',
    icon: LayoutDashboard,
    isActive: (p: string) => p === '/host',
  },
  {
    href: '/host/events',
    label: 'Events',
    icon: CalendarDays,
    isActive: (p: string) =>
      p.startsWith('/host/events') ||
      (p.startsWith('/host/') && !p.startsWith('/host/ngos') && !p.startsWith('/host/batches')),
  },
  {
    href: '/host/ngos',
    label: 'NGOs',
    icon: Building2,
    isActive: (p: string) => p.startsWith('/host/ngos'),
  },
  {
    href: '/host/batches',
    label: 'Surplus Batches',
    icon: PackageCheck,
    isActive: (p: string) => p.startsWith('/host/batches'),
  },
];

function SidebarMenuNav() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarMenu className="gap-1">
      {HOST_NAV_ITEMS.map(({ href, label, icon: Icon, isActive }) => {
        const active = isActive(pathname);
        return (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              isActive={active}
              render={<Link href={href} onClick={() => setOpenMobile(false)} />}
              className={cn(
                'h-10 rounded-sm border px-3 text-sm transition-colors',
                active
                  ? 'border-[#E2EBE5] border-l-2 border-l-[#14532D] bg-[#FFFFFF] font-semibold text-[#14532D] shadow-xs hover:bg-[#FFFFFF] hover:text-[#14532D]'
                  : 'border-transparent text-[#526057] hover:border-[#E2EBE5] hover:bg-[#FFFFFF]/70 hover:text-[#141815]',
              )}
            >
              <Icon
                size={16}
                strokeWidth={1.75}
                className={active ? 'text-[#14532D]' : 'text-[#526057]'}
              />
              <span>{label}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

export function AppSidebar() {
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar
      collapsible="offcanvas"
      className="inset-y-auto top-14 bottom-0 !h-[calc(100svh-3.5rem)] border-r border-[#E2EBE5] bg-[#EDF5F0]"
    >
      <SidebarHeader className="border-b border-[#E2EBE5] px-4 py-4">
        <div className="flex items-center gap-2.5">
          <Image
            src="/dd_logo.png"
            alt="DaawatDrop"
            width={2048}
            height={2048}
            className="h-7 w-7 object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-[#141815]">
              DaawatDrop
            </p>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14532D]">
              HOST CONSOLE
            </p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#526057]">
            OPERATIONS
          </SidebarGroupLabel>
          <SidebarGroupContent className="mt-1">
            <Suspense
              fallback={
                <div className="space-y-1">
                  {HOST_NAV_ITEMS.map((item) => (
                    <div key={item.href} className="px-3 py-2 text-sm text-[#526057]">
                      {item.label}
                    </div>
                  ))}
                </div>
              }
            >
              <SidebarMenuNav />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-[#E2EBE5] p-3">
        <Link
          href="/claim"
          onClick={() => setOpenMobile(false)}
          className="flex items-center justify-between rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#141815] transition-colors hover:bg-[#F9FCFA] hover:text-[#14532D]"
        >
          <span>NGO Claim Portal</span>
          <ExternalLink size={12} strokeWidth={1.75} />
        </Link>
        <Link
          href="/"
          onClick={() => setOpenMobile(false)}
          className="inline-flex items-center gap-2 px-2 py-1.5 font-mono text-xs font-medium text-[#526057] transition-colors hover:text-[#14532D]"
        >
          <ArrowLeft size={13} strokeWidth={1.75} />
          Back to Site
        </Link>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
