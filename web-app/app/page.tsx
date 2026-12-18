import Link from 'next/link';
import { Suspense } from 'react';
import {
  ArrowRight,
  Calculator,
  ClockAlert,
  Lock,
  PhoneOff,
  SlidersHorizontal,
  ThermometerSnowflake,
  Workflow,
} from 'lucide-react';
import {
  HeroKpiStrip,
  HeroRescueMap,
  ImpactLiveFeed,
  LandingDataProvider,
} from '@/components/LandingLiveSections';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { BatchGridSkeleton, KpiStripSkeleton, MapSkeleton } from '@/components/ui/skeletons';
import { cn } from '@/lib/utils';

const PROBLEM_CARDS = [
  {
    icon: ThermometerSnowflake,
    code: '01',
    title: 'Cold-Weather Drop-Offs',
    body: 'On 8°C–11°C winter nights, late guest arrivals and earlier departures leave 25%–35% of prepared wedding dishes untouched.',
  },
  {
    icon: ClockAlert,
    code: '02',
    title: 'Spoilage Window',
    body: 'Uncoordinated end-of-night cleanup wastes the critical 90-minute food-safety window before community kitchens can mobilize.',
  },
  {
    icon: PhoneOff,
    code: '03',
    title: 'Double-Claim Chaos',
    body: 'Manual WhatsApp forwards and phone trees trigger duplicate NGO dispatches to the same banquet hall—or zero pickup at all.',
  },
];

const SOLUTION_STEPS = [
  {
    icon: SlidersHorizontal,
    step: 'STEP 01',
    title: 'Live Headcount & Temp Input',
    body: 'Hosts slide actual guest turnout and ambient winter temperature directly from the venue console.',
  },
  {
    icon: Calculator,
    step: 'STEP 02',
    title: 'Deterministic Portion Math',
    body: 'Applies a 1.1x cold-evening consumption factor below 12°C and computes exact surplus kg & 0.35 kg meal counts.',
  },
  {
    icon: Workflow,
    step: 'STEP 03',
    title: 'AWS Step Functions & SES Dispatch',
    body: 'Emails signed claim links to PRIMARY NGOs immediately and escalates to BACKUP NGOs automatically if unclaimed.',
  },
  {
    icon: Lock,
    step: 'STEP 04',
    title: 'Atomic DynamoDB Claim Lock',
    body: 'Conditional writes guarantee first-responder exclusivity: 200 OK for the winner, 409 Conflict for concurrent claims.',
  },
];

export default function LandingPage() {
  return (
    <main className="bg-[#F9FCFA] text-[#141815]">
      <LandingDataProvider>
        {/* HERO SECTION (Static Left Copy + Suspense KPI & Map) */}
        <section id="live-map" className="border-b border-[#E2EBE5] bg-[#F9FCFA]">
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 border-x border-[#E2EBE5] lg:grid-cols-12 lg:divide-x lg:divide-[#E2EBE5]">
            <div className="flex flex-col justify-between px-4 py-10 sm:px-6 sm:py-14 lg:col-span-6 lg:px-10 lg:py-16 xl:px-14 xl:py-20">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                  REAL-TIME SURPLUS ORCHESTRATION • JABALPUR
                </p>
                <h1 className="mt-4 text-[clamp(2.25rem,5.5vw,5rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-[#141815]">
                  Zero Waste for <span className="text-[#14532D]">Winter Feasts</span>
                </h1>
                <p className="mt-5 max-w-xl text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
                  Weather-aware portion math paired with AWS Step Functions escalation and atomic
                  DynamoDB locking—routing extra wedding meals to verified NGOs in seconds.
                </p>

                <div className="mt-8 flex flex-wrap gap-3 sm:gap-4">
                  <Link
                    href="/host"
                    className={cn(
                      BRAND_PRIMARY_BTN_CLASS,
                      'inline-flex h-11 items-center gap-2 px-5 font-mono text-xs uppercase',
                    )}
                  >
                    Launch Host Console <ArrowRight size={15} strokeWidth={1.75} />
                  </Link>
                  <a
                    href="#live-feed"
                    className={cn(
                      BRAND_SECONDARY_BTN_CLASS,
                      'inline-flex h-11 items-center gap-2 px-5 font-mono text-xs uppercase',
                    )}
                  >
                    Live Rescue Feed
                  </a>
                </div>
              </div>

              <Suspense fallback={<KpiStripSkeleton columns={3} className="mt-10" />}>
                <HeroKpiStrip />
              </Suspense>
            </div>

            <div className="flex flex-col justify-between bg-[#EDF5F0] px-4 py-8 sm:px-6 sm:py-10 lg:col-span-6 lg:px-10 lg:py-12">
              <Suspense fallback={<MapSkeleton className="h-[400px] w-full" />}>
                <HeroRescueMap />
              </Suspense>
            </div>
          </div>
        </section>

        {/* 01 / PROBLEM SECTION (Static Shell) */}
        <section id="problem" className="border-b border-[#E2EBE5] bg-[#EDF5F0]">
          <div className="mx-auto max-w-[1440px] border-x border-[#E2EBE5] px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-20 xl:px-14 xl:py-24">
            <div className="flex items-center justify-between border-b border-[#E2EBE5] pb-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                01 / PROBLEM
              </span>
              <span className="font-mono text-xs text-[#526057]">01 / 03</span>
            </div>

            <h2 className="mt-8 max-w-4xl text-[clamp(1.75rem,3.5vw,3rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
              Winter wedding buffets over-prepare for cold evenings—and manual NGO coordination
              fails before food spoils.
            </h2>

            <div className="mt-10 grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF] md:grid-cols-3 md:divide-x md:divide-y-0">
              {PROBLEM_CARDS.map(({ icon: Icon, code, title, body }) => (
                <article key={code} className="p-4 sm:p-5 lg:p-7">
                  <div className="flex items-center justify-between">
                    <span className="grid size-9 place-items-center rounded-sm border border-[#E2EBE5] bg-[#EDF5F0] text-[#14532D]">
                      <Icon size={18} strokeWidth={1.75} />
                    </span>
                    <span className="font-mono text-xs text-[#526057]">{code}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold tracking-tight text-[#141815]">
                    {title}
                  </h3>
                  <p className="mt-2 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
                    {body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 02 / SOLUTION SECTION (Static Shell) */}
        <section id="solution" className="border-b border-[#E2EBE5] bg-[#F9FCFA]">
          <div className="mx-auto max-w-[1440px] border-x border-[#E2EBE5] px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-20 xl:px-14 xl:py-24">
            <div className="flex items-center justify-between border-b border-[#E2EBE5] pb-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                02 / SOLUTION
              </span>
              <span className="font-mono text-xs text-[#526057]">02 / 03</span>
            </div>

            <h2 className="mt-8 max-w-4xl text-[clamp(1.75rem,3.5vw,3rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
              Deterministic forecasting meets serverless escalation and single-table locking.
            </h2>

            <div className="mt-10 grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
              {SOLUTION_STEPS.map(({ icon: Icon, step, title, body }) => (
                <article key={step} className="flex flex-col justify-between p-4 sm:p-5 lg:p-7">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#14532D]">
                        {step}
                      </span>
                      <Icon size={18} strokeWidth={1.75} className="text-[#141815]" />
                    </div>
                    <h3 className="mt-6 text-base font-semibold tracking-tight text-[#141815]">
                      {title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#526057]">{body}</p>
                  </div>
                  <div className="mt-6 border-t border-[#E2EBE5] pt-3 font-mono text-[10px] uppercase tracking-wider text-[#526057]">
                    AWS SAM · NODE.JS 22
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 03 / IMPACT & LIVE RESCUE FEED SECTION */}
        <section id="impact" className="bg-[#EDF5F0]">
          <div
            id="live-feed"
            className="mx-auto max-w-[1440px] border-x border-[#E2EBE5] px-4 py-10 sm:px-6 sm:py-14 lg:px-10 lg:py-20 xl:px-14 xl:py-24"
          >
            <div className="flex items-center justify-between border-b border-[#E2EBE5] pb-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                03 / IMPACT
              </span>
              <span className="font-mono text-xs text-[#526057]">03 / 03</span>
            </div>

            <div className="mt-8">
              <h2 className="text-[clamp(1.75rem,3.5vw,3rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
                Live Rescue Feed &amp; Active Venues
              </h2>
              <p className="mt-2 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
                Real-time DynamoDB GSI1 state across surplus batches, wedding events, and partner
                NGOs.
              </p>
            </div>

            <Suspense fallback={<BatchGridSkeleton count={3} className="mt-6" />}>
              <ImpactLiveFeed />
            </Suspense>
          </div>
        </section>
      </LandingDataProvider>
    </main>
  );
}
