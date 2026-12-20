import Image from 'next/image';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-[#E0E0E0] bg-white text-[#0A0A0A]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
        <div className="border-x border-[#E0E0E0]">
          <div className="grid grid-cols-1 divide-y divide-[#E0E0E0] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-8 lg:p-10">
              <Link href="/" className="inline-flex items-center" aria-label="DaawatDrop home">
                <Image
                  src="/dd_logo_full.png"
                  alt="DaawatDrop"
                  width={4096}
                  height={1024}
                  className="h-7 w-auto object-contain"
                />
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#525252]">
                Turning event surplus into timely meals across Jabalpur.
              </p>
            </div>

            <div className="p-6 sm:p-8 lg:p-10">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                PRODUCT
              </p>
              <ul className="mt-4 space-y-2.5 text-sm tracking-[0.02em] text-[#0A0A0A]">
                <li>
                  <Link
                    href="/#problem"
                    className="text-[#525252] transition-colors hover:text-[#0A0A0A]"
                  >
                    Problem
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#solution"
                    className="text-[#525252] transition-colors hover:text-[#0A0A0A]"
                  >
                    Solution
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#impact"
                    className="text-[#525252] transition-colors hover:text-[#0A0A0A]"
                  >
                    Impact
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#live-map"
                    className="text-[#525252] transition-colors hover:text-[#0A0A0A]"
                  >
                    Live Rescue Map
                  </Link>
                </li>
                <li>
                  <Link
                    href="/host"
                    className="text-[#525252] transition-colors hover:text-[#0A0A0A]"
                  >
                    Host Console
                  </Link>
                </li>
              </ul>
            </div>

            <div className="p-6 sm:p-8 lg:p-10">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                COMMUNITY
              </p>
              <p className="mt-4 text-sm font-medium tracking-[0.02em] text-[#0A0A0A]">
                Jabalpur, Madhya Pradesh
              </p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#525252]">
                Built for local wedding halls, caterers, and registered NGOs coordinating same-night
                food pickups.
              </p>
              <p className="mt-4 font-mono text-xs text-[#666666]">
                Want to join as a partner NGO? Open the Host Console to get listed.
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2 border-t border-[#E0E0E0] bg-[#FAFAFA] px-6 py-4 font-mono text-xs tracking-[0.06em] text-[#666666] sm:flex-row sm:items-center sm:px-8 lg:px-10">
            <span>© 2026 DaawatDrop</span>
            <span className="inline-flex items-center gap-2 leading-none">
              <span className="size-1.5 shrink-0 rounded-full bg-[#16A34A]" />
              Serving Jabalpur
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
