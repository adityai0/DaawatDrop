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
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';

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
    <SidebarMenu>
      {HOST_NAV_ITEMS.map(({ href, label, icon: Icon, isActive }) => {
        const active = isActive(pathname);
        return (
          <SidebarMenuItem key={href}>
            <SidebarMenuButton
              isActive={active}
              tooltip={label}
              size="default"
              render={<Link href={href} onClick={() => setOpenMobile(false)} />}
            >
              <Icon className={active ? 'text-[#2563EB]' : undefined} />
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
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="DaawatDrop"
              render={<Link href="/" onClick={() => setOpenMobile(false)} />}
            >
              <Image
                src="/dd_logo.png"
                alt="DaawatDrop"
                width={2048}
                height={2048}
                className="size-7 shrink-0 rounded-sm object-contain"
              />
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold tracking-[0.03em] text-[#0A0A0A]">
                  DaawatDrop
                </span>
                <span className="truncate font-mono text-[10px] uppercase tracking-[0.16em] text-[#525252]">
                  Host Console
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase tracking-[0.16em]">Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <Suspense
              fallback={
                <SidebarMenu>
                  {HOST_NAV_ITEMS.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton disabled>
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              }
            >
              <SidebarMenuNav />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="NGO Claim Portal"
              render={<Link href="/claim" onClick={() => setOpenMobile(false)} />}
            >
              <ExternalLink />
              <span>NGO Claim Portal</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Back to Site"
              render={<Link href="/" onClick={() => setOpenMobile(false)} />}
            >
              <ArrowLeft />
              <span>Back to Site</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
