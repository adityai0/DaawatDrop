'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { isLiveApiConfigured } from '@/lib/api';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/#problem', label: 'Problem' },
  { href: '/#solution', label: 'Solution' },
  { href: '/#impact', label: 'Impact' },
  { href: '/#live-map', label: 'Live Map' },
];

function ApiStatusPill() {
  const liveApi = isLiveApiConfigured();
  return (
    <span className="ml-3 inline-flex shrink-0 items-center gap-2 rounded-sm border border-[#D4D4D8] bg-white px-3 py-1.5 font-mono text-[10px] font-medium uppercase leading-none tracking-[0.16em] text-[#171717]">
      <span
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          liveApi ? 'animate-pulse bg-[#16A34A]' : 'bg-rose-600',
        )}
      />
      <span className="whitespace-nowrap">{liveApi ? 'API LIVE' : 'API UNSET'}</span>
    </span>
  );
}

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = () => setMobileOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#E0E0E0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
        <div className="flex h-14 items-center justify-between gap-4 border-x border-[#E0E0E0] px-4 sm:px-6 lg:px-10">
          {/* Left: Logo vertically aligned with API LIVE pill */}
          <div className="flex min-w-0 items-center">
            <Link
              href="/"
              onClick={closeMenu}
              aria-label="DaawatDrop home"
              className="flex items-center"
            >
              <Image
                src="/dd_logo_full.png"
                alt="DaawatDrop"
                width={4096}
                height={1024}
                priority
                className="hidden h-7 w-auto object-contain sm:block"
              />
              <span className="flex items-center gap-2 sm:hidden">
                <Image
                  src="/dd_logo.png"
                  alt="DaawatDrop"
                  width={2048}
                  height={2048}
                  priority
                  className="h-7 w-7 object-contain"
                />
                <span className="text-[15px] font-semibold leading-none tracking-[0.04em] text-[#0A0A0A]">
                  DaawatDrop
                </span>
              </span>
            </Link>

            <Suspense fallback={null}>
              <ApiStatusPill />
            </Suspense>
          </div>

          {/* Center: Desktop links */}
          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="whitespace-nowrap text-[12px] font-medium uppercase leading-none tracking-[0.14em] text-[#525252] transition-colors hover:text-[#0A0A0A]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Right: Host Console CTA & mobile hamburger */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/host"
              className={cn(
                PRIMARY_BTN_CLASS,
                'hidden h-9 px-4 text-xs tracking-[0.06em] md:inline-flex',
              )}
            >
              Host Console
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className={cn(SECONDARY_BTN_CLASS, 'size-9 md:hidden')}
            >
              {mobileOpen ? (
                <X size={16} strokeWidth={1.75} />
              ) : (
                <Menu size={16} strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Simple flat full-width mobile dropdown */}
      {mobileOpen && (
        <div className="border-t border-[#E0E0E0] bg-white md:hidden">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
            <nav
              aria-label="Mobile navigation"
              className="flex flex-col divide-y divide-[#E0E0E0] border-x border-[#E0E0E0]"
            >
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className="px-4 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#0A0A0A] transition-colors hover:bg-[#FAFAFA]"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/claim"
                onClick={closeMenu}
                className="px-4 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#525252] transition-colors hover:bg-[#FAFAFA] hover:text-[#0A0A0A]"
              >
                Open Pickups
              </Link>
              <div className="p-4">
                <Link
                  href="/host"
                  onClick={closeMenu}
                  className={cn(PRIMARY_BTN_CLASS, 'h-10 w-full text-sm')}
                >
                  Host Console
                </Link>
              </div>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
