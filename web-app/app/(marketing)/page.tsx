import Image from 'next/image';
import Link from 'next/link';
import { Suspense } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  PhoneOff,
  Users,
} from 'lucide-react';
import {
  HeroKpiStrip,
  ImpactMetricsGrid,
  LandingDataProvider,
  LiveRescueMapSection,
} from '@/components/LandingLiveSections';
import { FlatKpiSkeleton, FlatMapSkeleton } from '@/components/flat-states';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import { cn } from '@/lib/utils';

const PROBLEM_POINTS = [
  {
    number: '01',
    icon: Users,
    title: 'Unpredictable turnout',
    body: 'On cold winter nights, fewer guests arrive and dinners end earlier than expected. Extra trays of fresh food stay untouched on the buffet line.',
  },
  {
    number: '02',
    icon: Clock,
    title: 'Short safety window',
    body: 'Good cooked food stays safe to share for only a couple of hours. Once cleanup starts without a pickup plan, venues have no choice but to throw it away.',
  },
  {
    number: '03',
    icon: PhoneOff,
    title: 'Manual calls fall behind',
    body: 'Calling numbers one by one or forwarding group messages causes delays, missed replies, or two teams showing up for the same batch.',
  },
];

const SOLUTION_STEPS = [
  {
    step: 'STEP 01',
    icon: ClipboardList,
    title: 'Log Surplus',
    body: 'Event staff enter actual guest turnout and leftover dishes in under a minute to see how many meals are ready to share.',
  },
  {
    step: 'STEP 02',
    icon: Bell,
    title: 'Instant NGO Alert',
    body: 'Verified partner NGOs near the venue receive clear meal details, pickup deadlines, and a direct link right away. Backup teams are notified if no one responds in time.',
  },
  {
    step: 'STEP 03',
    icon: CheckCircle2,
    title: 'Confirmed Pickup',
    body: 'The first team to confirm gets exclusive ownership of the pickup, so hosts know exactly who is on the way and no duplicate trips happen.',
  },
];

function PatternSeparator() {
  return (
    <div className="border-y border-[#E0E0E0] bg-white" aria-hidden="true">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
        <div className="pattern-divider border-x border-[#E0E0E0]" />
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main className="bg-white text-[#0A0A0A]">
      <LandingDataProvider>
        {/* HERO */}
        <section className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
            <div className="border-x border-[#E0E0E0] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                <div className="lg:col-span-7">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                    SURPLUS FOOD RESCUE / JABALPUR
                  </p>
                  <h1 className="mt-5 text-[clamp(2.35rem,4.8vw,4.35rem)] font-semibold leading-[1.08] tracking-[0.005em] text-[#0A0A0A]">
                    Fresh meals should reach people, not bins.
                  </h1>
                  <p className="mt-5 max-w-xl text-[clamp(0.95rem,1.15vw,1.1rem)] leading-relaxed text-[#525252]">
                    DaawatDrop helps weddings, banquets, and caterers in Jabalpur pass fresh
                    leftover food to verified local NGOs before it spoils.
                  </p>

                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link href="/host" className={cn(PRIMARY_BTN_CLASS, 'h-11 px-5 text-sm')}>
                      Open Host Console
                      <ArrowRight size={15} strokeWidth={1.75} />
                    </Link>
                    <a href="#live-map" className={cn(SECONDARY_BTN_CLASS, 'h-11 px-5 text-sm')}>
                      View Live Map
                    </a>
                  </div>
                </div>

                {/* Minimal editorial food-rescue illustration on right side of hero */}
                <div className="flex justify-center lg:col-span-5 lg:justify-end">
                  <Image
                    src="/hero-food-illustration.jpg"
                    alt="Illustration of covered serving trays, stacked tiffin box, bowls of dal and rice, and fresh herbs ready for pickup"
                    width={1024}
                    height={768}
                    priority
                    className="h-auto w-full max-w-[380px] object-contain mix-blend-multiply lg:max-w-[460px]"
                  />
                </div>
              </div>

              <div className="mt-10 lg:mt-12">
                <Suspense fallback={<FlatKpiSkeleton columns={3} />}>
                  <HeroKpiStrip />
                </Suspense>
              </div>
            </div>
          </div>
        </section>

        <PatternSeparator />

        {/* 01 / PROBLEM */}
        <section id="problem" className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
            <div className="border-x border-[#E0E0E0] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-4">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                  01 / PROBLEM
                </span>
                <span className="font-mono text-[11px] tracking-[0.12em] text-[#666666]">
                  01 / 03
                </span>
              </div>

              <h2 className="mt-8 max-w-3xl text-[clamp(1.75rem,3.2vw,2.65rem)] font-semibold leading-[1.12] tracking-[0.005em] text-[#0A0A0A]">
                Large gatherings leave good food behind because there is no fast way to hand it off.
              </h2>

              <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
                {PROBLEM_POINTS.map(({ number, icon: Icon, title, body }) => (
                  <article
                    key={number}
                    className="rounded-sm border border-[#E0E0E0] bg-white p-6 sm:p-7"
                  >
                    <div className="flex items-center justify-between">
                      <Icon size={18} strokeWidth={1.6} className="shrink-0 text-[#0A0A0A]" />
                      <span className="font-mono text-xs leading-none tracking-[0.12em] text-[#666666]">
                        {number}
                      </span>
                    </div>
                    <h3 className="mt-6 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                      {title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#525252]">{body}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <PatternSeparator />

        {/* 02 / SOLUTION */}
        <section id="solution" className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
            <div className="border-x border-[#E0E0E0] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-4">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                  02 / SOLUTION
                </span>
                <span className="font-mono text-[11px] tracking-[0.12em] text-[#666666]">
                  02 / 03
                </span>
              </div>

              <h2 className="mt-8 max-w-3xl text-[clamp(1.75rem,3.2vw,2.65rem)] font-semibold leading-[1.12] tracking-[0.005em] text-[#0A0A0A]">
                Three simple steps from kitchen table to community meal.
              </h2>

              <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
                {SOLUTION_STEPS.map(({ step, icon: Icon, title, body }) => (
                  <article
                    key={step}
                    className="flex flex-col justify-between rounded-sm border border-[#E0E0E0] bg-white p-6 sm:p-7"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-medium uppercase leading-none tracking-[0.18em] text-[#525252]">
                          {step}
                        </span>
                        <Icon size={18} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
                      </div>
                      <h3 className="mt-6 text-lg font-semibold tracking-[0.015em] text-[#0A0A0A]">
                        {title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#525252]">{body}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <PatternSeparator />

        {/* 03 / IMPACT */}
        <section id="impact" className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
            <div className="border-x border-[#E0E0E0] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <div className="flex items-center justify-between border-b border-[#E0E0E0] pb-4">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                  03 / IMPACT
                </span>
                <span className="font-mono text-[11px] tracking-[0.12em] text-[#666666]">
                  03 / 03
                </span>
              </div>

              <div className="mt-8 max-w-3xl">
                <h2 className="text-[clamp(1.75rem,3.2vw,2.65rem)] font-semibold leading-[1.12] tracking-[0.005em] text-[#0A0A0A]">
                  Current reach across Jabalpur.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                  Live totals from registered venues, open pickups, and verified partner NGOs in our
                  network.
                </p>
              </div>

              <Suspense fallback={<FlatKpiSkeleton columns={4} className="mt-10" />}>
                <ImpactMetricsGrid />
              </Suspense>
            </div>
          </div>
        </section>

        <PatternSeparator />

        {/* LIVE RESCUE MAP */}
        <section id="live-map" className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
            <div className="border-x border-[#E0E0E0] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
              <Suspense fallback={<FlatMapSkeleton className="h-[460px] w-full" />}>
                <LiveRescueMapSection />
              </Suspense>
            </div>
          </div>
        </section>

        <PatternSeparator />

        {/* FINAL CTA */}
        <section className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-16 xl:px-24">
            <div className="border-x border-[#E0E0E0] px-5 py-14 sm:px-8 sm:py-20 lg:px-12 lg:py-24">
              <div className="flex flex-col items-start justify-between gap-8 rounded-sm border border-[#E0E0E0] bg-[#FAFAFA] p-6 sm:p-10 lg:flex-row lg:items-center lg:p-12">
                <div className="max-w-2xl">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
                    GET STARTED
                  </p>
                  <h2 className="mt-3 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-[0.005em] text-[#0A0A0A]">
                    Hosting an event or running an NGO kitchen?
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                    Register your venue to log leftover trays in seconds, or view open pickups ready
                    for collection tonight.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Link href="/host" className={cn(PRIMARY_BTN_CLASS, 'h-11 px-5 text-sm')}>
                    Open Host Console
                    <ArrowRight size={15} strokeWidth={1.75} />
                  </Link>
                  <Link href="/claim" className={cn(SECONDARY_BTN_CLASS, 'h-11 px-5 text-sm')}>
                    Browse Open Pickups
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </LandingDataProvider>
    </main>
  );
}
