'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { cn } from '@/lib/utils';

function FooterContainer({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFullWidthApp = pathname.startsWith('/host') || pathname.startsWith('/claim');

  return (
    <div
      className={cn(
        isFullWidthApp ? 'w-full' : 'mx-auto max-w-[1440px] border-x border-[#E2EBE5]',
      )}
    >
      {children}
    </div>
  );
}

export function Footer() {
  const content = (
    <>
      <div className="grid grid-cols-1 divide-y divide-[#E2EBE5] md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="p-6 sm:p-8 lg:p-10">
          <Link href="/" className="inline-block" aria-label="DaawatDrop home">
            <Image
              src="/dd_logo_full.png"
              alt="DaawatDrop"
              width={4096}
              height={1024}
              className="h-7 w-auto object-contain"
            />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#526057]">
            Real-time winter surplus food rescue orchestrated on AWS for Jabalpur.
          </p>
        </div>

        <div className="p-6 sm:p-8 lg:p-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
            NAVIGATION
          </p>
          <ul className="mt-3 space-y-2 text-sm text-[#141815]">
            <li>
              <Link href="/" className="transition-colors hover:text-[#14532D]">
                Landing Page
              </Link>
            </li>
            <li>
              <Link href="/host" className="transition-colors hover:text-[#14532D]">
                Host Console
              </Link>
            </li>
            <li>
              <Link href="/host/events" className="transition-colors hover:text-[#14532D]">
                Events CRUD
              </Link>
            </li>
            <li>
              <Link href="/host/ngos" className="transition-colors hover:text-[#14532D]">
                NGOs Directory
              </Link>
            </li>
            <li>
              <Link href="/#live-feed" className="transition-colors hover:text-[#14532D]">
                Live Rescue Feed
              </Link>
            </li>
          </ul>
        </div>

        <div className="p-6 sm:p-8 lg:p-10">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
            STACK
          </p>
          <ul className="mt-3 space-y-1.5 font-mono text-xs text-[#526057]">
            <li>AWS Step Functions</li>
            <li>DynamoDB + GSI1</li>
            <li>Lambda + HTTP API</li>
            <li>Amazon SES &amp; SNS</li>
            <li>Next.js + Leaflet</li>
          </ul>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-2 border-t border-[#E2EBE5] bg-[#FFFFFF] px-6 py-4 font-mono text-xs text-[#526057] sm:flex-row sm:items-center sm:px-8 lg:px-10">
        <span>© 2026 DaawatDrop</span>
        <span>Built for Winter Hacks • Jabalpur, MP</span>
      </div>
    </>
  );

  return (
    <footer className="relative z-20 border-t border-[#E2EBE5] bg-[#EDF5F0] text-[#141815]">
      <Suspense
        fallback={
          <div className="mx-auto max-w-[1440px] border-x border-[#E2EBE5]">{content}</div>
        }
      >
        <FooterContainer>{content}</FooterContainer>
      </Suspense>
    </footer>
  );
}
