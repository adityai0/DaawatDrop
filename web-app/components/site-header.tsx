'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  { href: '/', label: 'Home' },
  { href: '/host', label: 'Host Event' },
  { href: '/claim', label: 'NGO Claim Feed' },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-zinc-200 bg-white">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          className="flex items-center gap-2 font-semibold tracking-tight text-zinc-950"
          href="/"
          aria-label="FeastLoop home"
        >
          <span
            aria-hidden="true"
            className="grid size-7 place-items-center bg-amber-600 text-xs font-bold text-white"
          >
            DS
          </span>
          DawatSync
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-2">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-sm px-2.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950'}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
