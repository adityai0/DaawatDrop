'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useState } from 'react';
import { ArrowRight, Menu, Radio, X } from 'lucide-react';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { isLiveApiConfigured } from '@/lib/api';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/#problem', label: 'PROBLEM' },
  { href: '/#solution', label: 'SOLUTION' },
  { href: '/#impact', label: 'IMPACT' },
  { href: '/#live-map', label: 'LIVE MAP' },
];

function NavbarInner() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isFullWidthApp = pathname.startsWith('/host') || pathname.startsWith('/claim');
  const liveApi = isLiveApiConfigured();

  const closeMenu = () => setMobileOpen(false);

  return (
    <>
      <div
        className={cn(
          'flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-10',
          isFullWidthApp ? 'w-full' : 'mx-auto max-w-[1440px] border-x border-[#E2EBE5] xl:px-14',
        )}
      >
        {/* Left Brand */}
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="DaawatDrop home" className="flex items-center gap-2.5">
            <Image
              src="/dd_logo_full.png"
              alt="DaawatDrop"
              width={4096}
              height={1024}
              priority
              className="hidden h-8 w-auto object-contain md:block"
            />
            <span className="flex items-center gap-2 md:hidden">
              <Image
                src="/dd_logo.png"
                alt="DaawatDrop"
                width={2048}
                height={2048}
                priority
                className="h-7 w-7 object-contain"
              />
              <span className="text-base font-semibold tracking-tight text-[#141815]">
                DaawatDrop
              </span>
            </span>
          </Link>

          <span
            className={cn(
              'hidden items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider lg:inline-flex',
              liveApi
                ? 'border-[#14532D]/25 bg-[#EAF4EC] text-[#14532D]'
                : 'border-rose-700/25 bg-rose-50 text-rose-800',
            )}
          >
            <span
              className={cn(
                'size-1.5 rounded-full',
                liveApi ? 'animate-pulse bg-[#14532D]' : 'bg-rose-700',
              )}
            />
            {liveApi ? 'API LIVE' : 'API UNSET'}
          </span>
        </div>

        {/* Desktop Nav Links */}
        <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="font-mono text-xs font-medium uppercase tracking-wider text-[#526057] transition-colors hover:text-[#14532D]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right Actions (Desktop) & Hamburger (Mobile) */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/claim"
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'hidden h-9 items-center px-3.5 font-mono text-xs md:inline-flex',
            )}
          >
            Claim Feed
          </Link>
          <Link
            href="/host"
            className={cn(
              BRAND_PRIMARY_BTN_CLASS,
              'hidden h-9 items-center gap-1.5 px-4 font-mono text-xs md:inline-flex',
            )}
          >
            Host Console
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-9 w-9 items-center justify-center md:hidden',
            )}
          >
            {mobileOpen ? (
              <X size={18} strokeWidth={1.75} />
            ) : (
              <Menu size={18} strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-[86vw] max-w-sm border-l border-[#E2EBE5] bg-[#F9FCFA] p-0 text-[#141815] md:hidden"
        >
          <SheetHeader className="flex-row items-center justify-between border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <Image
                src="/dd_logo.png"
                alt="DaawatDrop"
                width={2048}
                height={2048}
                className="h-7 w-7 object-contain"
              />
              <div>
                <SheetTitle className="text-sm font-semibold tracking-tight text-[#141815]">
                  DaawatDrop
                </SheetTitle>
                <SheetDescription className="font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                  JABALPUR SURPLUS RESCUE
                </SheetDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={closeMenu}
              aria-label="Close navigation menu"
              className={cn(
                BRAND_SECONDARY_BTN_CLASS,
                'inline-flex h-8 w-8 items-center justify-center',
              )}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </SheetHeader>

          <div className="flex flex-1 flex-col justify-between p-5">
            <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  className="flex items-center justify-between px-4 py-3.5 font-mono text-xs font-medium uppercase tracking-wider text-[#141815] transition-colors hover:bg-[#EDF5F0] hover:text-[#14532D]"
                >
                  <span>{link.label}</span>
                  <ArrowRight size={14} strokeWidth={1.75} className="text-[#526057]" />
                </Link>
              ))}
              <Link
                href="/#live-feed"
                onClick={closeMenu}
                className="flex items-center justify-between px-4 py-3.5 font-mono text-xs font-medium uppercase tracking-wider text-[#14532D] transition-colors hover:bg-[#EAF4EC]"
              >
                <span className="inline-flex items-center gap-2">
                  <Radio size={14} strokeWidth={1.75} /> Live Rescue Feed
                </span>
                <ArrowRight size={14} strokeWidth={1.75} />
              </Link>
            </nav>

            <div className="mt-6 flex flex-col gap-2.5 border-t border-[#E2EBE5] pt-5">
              <Link
                href="/claim"
                onClick={closeMenu}
                className={cn(
                  BRAND_SECONDARY_BTN_CLASS,
                  'inline-flex h-10 w-full items-center justify-center font-mono text-xs',
                )}
              >
                Open Claim Feed
              </Link>
              <Link
                href="/host"
                onClick={closeMenu}
                className={cn(
                  BRAND_PRIMARY_BTN_CLASS,
                  'inline-flex h-11 w-full items-center justify-center gap-2 font-mono text-xs',
                )}
              >
                Host Console <ArrowRight size={14} strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#E2EBE5] bg-[#F9FCFA]/90 backdrop-blur-sm">
      <Suspense
        fallback={
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between border-x border-[#E2EBE5] px-4 sm:px-6 lg:px-10 xl:px-14">
            <span className="font-sans text-sm font-semibold text-[#141815]">DaawatDrop</span>
            <span className={cn(BRAND_PRIMARY_BTN_CLASS, 'px-3.5 py-1.5 font-mono text-xs')}>
              Host Console
            </span>
          </div>
        }
      >
        <NavbarInner />
      </Suspense>
    </header>
  );
}
