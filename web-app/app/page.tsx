import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  BellRing,
  ChefHat,
  CloudSun,
  HeartHandshake,
  MoveRight,
} from 'lucide-react';
import { SiteHeader } from '@/components/site-header';

const steps = [
  {
    number: '01',
    title: 'Forecast',
    body: 'Pull live winter temperature to calculate exact dish quantities in kilograms and liters.',
    icon: CloudSun,
  },
  {
    number: '02',
    title: 'Schedule',
    body: 'EventBridge triggers a smart end-of-event surplus check automatically.',
    icon: CalendarDays,
  },
  {
    number: '03',
    title: 'Rescue',
    body: 'Mark surplus and nearby NGOs receive instant SNS alerts to claim pickup.',
    icon: HeartHandshake,
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-7xl gap-12 px-4 pb-16 pt-14 sm:px-6 md:grid-cols-12 md:items-center md:py-24 lg:px-8">
          <div className="md:col-span-8">
            <h1 className="font-display max-w-4xl text-balance text-4xl font-bold leading-[1.12] tracking-[-0.045em] text-zinc-950 sm:text-6xl lg:text-7xl">
              Forecast winter feasts.{' '}
              <span className="text-amber-700">Rescue every extra plate.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-base leading-7 text-zinc-600 sm:text-lg">
              Evening cold changes how guests eat. DawatSync adjusts your winter wedding or party
              quantities—and routes every surplus plate to nearby NGOs before the night is over.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/host"
                className="inline-flex h-11 items-center justify-center gap-2 bg-amber-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-amber-700"
              >
                Plan an Event <ArrowRight size={16} />
              </Link>
              <Link
                href="/claim"
                className="inline-flex h-11 items-center justify-center gap-2 border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-50"
              >
                Claim Surplus Food <ArrowDownRight size={16} />
              </Link>
            </div>
          </div>
          <div className="relative hidden min-h-80 border border-zinc-200 bg-white p-5 md:col-span-4 md:flex md:flex-col md:justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Tonight · Jabalpur
              </span>
              <CloudSun className="text-amber-700" size={20} />
            </div>
            <div>
              <div className="font-display text-7xl font-semibold tracking-[-0.06em]">
                10<span className="text-3xl">°C</span>
              </div>
              <p className="mt-1 text-sm text-zinc-500">Cold evening forecast</p>
            </div>
            <div className="border-t border-zinc-200 pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-600">Hot dish multiplier</span>
                <span className="font-semibold text-amber-700">+18%</span>
              </div>
              <div className="mt-3 h-1.5 bg-zinc-100">
                <div className="h-full w-[72%] bg-amber-600" />
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs font-medium text-emerald-700">
                <span className="size-2 bg-emerald-600" /> Rescue network ready
              </div>
            </div>
          </div>
        </section>
        <section
          aria-label="Live platform statistics"
          className="border-y border-zinc-200 bg-white"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-zinc-200 px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-8">
            {[
              ['10°C', 'Evening Temp Adjustment'],
              ['450+', 'Plates Rescued'],
              ['1-Click', 'SNS NGO Alerts'],
            ].map(([value, label]) => (
              <div key={label} className="flex items-center gap-4 py-5 sm:px-6">
                <span className="font-display text-2xl font-semibold tracking-tight text-zinc-950">
                  {value}
                </span>
                <span className="text-sm text-zinc-500">{label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
                A better end to every event
              </p>
              <h2 className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                How DawatSync works
              </h2>
            </div>
            <ChefHat aria-hidden="true" className="hidden text-zinc-400 sm:block" size={25} />
          </div>
          <div className="grid border border-zinc-200 bg-white md:grid-cols-3 md:divide-x md:divide-zinc-200">
            {steps.map(({ number, title, body, icon: Icon }) => (
              <article
                key={number}
                className="flex min-h-56 flex-col border-b border-zinc-200 p-6 last:border-b-0 md:border-b-0 md:p-7"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-amber-700">{number}</span>
                  <Icon size={19} strokeWidth={1.7} className="text-zinc-500" />
                </div>
                <h3 className="font-display mt-8 text-xl font-semibold">{title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-6 text-zinc-600">{body}</p>
              </article>
            ))}
          </div>
          <div className="mt-14 border-t border-zinc-200 pt-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Built on AWS
              </span>
              <MoveRight aria-hidden="true" size={16} className="text-amber-700" />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                'Next.js on Amplify',
                'API Gateway',
                'AWS Lambda',
                'EventBridge Scheduler',
                'DynamoDB',
                'Amazon SNS',
              ].map((item, index) => (
                <div
                  key={item}
                  className="flex items-center gap-2 border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700"
                >
                  <span>{item}</span>
                  {index < 5 && (
                    <span aria-hidden="true" className="text-amber-700">
                      →
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
        <footer className="border-t border-zinc-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>DawatSync · Thoughtful portions, warmer communities.</span>
            <Link
              href="/host"
              className="inline-flex items-center gap-2 font-semibold text-zinc-800 hover:text-amber-700"
            >
              Build tonight&apos;s forecast <ArrowRight size={14} />
            </Link>
          </div>
        </footer>
      </main>
    </>
  );
}
