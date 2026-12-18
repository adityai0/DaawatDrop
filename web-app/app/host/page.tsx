'use client';

import { useState } from 'react';
import { SiteHeader } from '@/components/site-header';
import { createEvent, triggerSurplus } from '@/lib/api';
import type { CreateEventPayload, DawatEvent, EventType, SurplusDetails } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { CalendarClock, Check, CloudSun, Info, Send, Snowflake } from 'lucide-react';

const dishData = [
  { dish: 'Dal Makhani', base: 32, unit: 'kg', plates: 0.16 },
  { dish: 'Paneer Tikka', base: 28, unit: 'kg', plates: 0.14 },
  { dish: 'Jeera Rice', base: 40, unit: 'kg', plates: 0.2 },
  { dish: 'Gajar ka Halwa', base: 18, unit: 'kg', plates: 0.09 },
  { dish: 'Hot Chai / Coffee', base: 36, unit: 'L', plates: 0.18 },
];
const eventTypes: EventType[] = ['Winter Wedding', 'House Party', 'Community Dinner / Langar'];

export default function HostPage() {
  const [city, setCity] = useState('Jabalpur');
  const [guests, setGuests] = useState(200);
  const [eventType, setEventType] = useState<EventType>('Winter Wedding');
  const [adults, setAdults] = useState(70);
  const [kids, setKids] = useState(20);
  const [elders, setElders] = useState(10);
  const [demoMode, setDemoMode] = useState(false);
  const [event, setEvent] = useState<DawatEvent | null>(null);
  const [notice, setNotice] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [summary, setSummary] = useState('Dal makhani, paneer tikka & jeera rice');
  const [portions, setPortions] = useState(45);
  const [deadline, setDeadline] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const submitForecast = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload: CreateEventPayload = {
      city,
      guests,
      eventType,
      ageMix: { adults, kids, elders },
      demoMode,
    };
    const created = await createEvent(payload);
    setEvent(created);
    setNotice(
      demoMode
        ? 'Forecast saved. EventBridge demo surplus check scheduled for 60 seconds.'
        : 'Forecast saved. Your EventBridge surplus check is scheduled.',
    );
  };

  const submitSurplus = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!event) return;
    setSaving(true);
    const payload: SurplusDetails = {
      summary,
      portions,
      pickupDeadline: deadline || 'Today, 10:30 PM',
      address,
    };
    const result = await triggerSurplus(event.id, payload);
    setNotice(result.message);
    setDialogOpen(false);
    setSaving(false);
  };

  const inputClass =
    'mt-1.5 h-10 w-full border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none focus:border-amber-600 focus:ring-1 focus:ring-amber-600';

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">
              Host workspace / winter 2026
            </p>
            <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight">
              Event planner
            </h1>
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Snowflake size={16} className="text-amber-700" /> Weather-aware portions
          </div>
        </div>
        {notice && (
          <div
            role="status"
            className="mb-5 flex items-start gap-3 border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-800"
          >
            <Check className="mt-0.5" size={17} />
            {notice}
          </div>
        )}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="border border-zinc-200 bg-white p-5 sm:p-6 lg:col-span-5">
            <div className="mb-5 border-b border-zinc-200 pb-4">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">
                01 · Configure
              </p>
              <h2 className="font-display mt-2 text-xl font-semibold">Event details</h2>
            </div>
            <form onSubmit={submitForecast} className="flex flex-col gap-4">
              <label className="text-sm font-medium">
                City
                <input
                  className={inputClass}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Guest count
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={10000}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  required
                />
              </label>
              <label className="text-sm font-medium">
                Event type
                <select
                  className={inputClass}
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as EventType)}
                >
                  {eventTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
              </label>
              <fieldset className="border-t border-zinc-200 pt-4">
                <legend className="mb-3 text-sm font-medium">
                  Age mix <span className="font-normal text-zinc-500">· portion adjustment</span>
                </legend>
                <div className="flex flex-col gap-3">
                  {[
                    ['Adults', adults, setAdults],
                    ['Kids', kids, setKids],
                    ['Elders', elders, setElders],
                  ].map(([label, value, setValue]) => (
                    <label
                      key={label as string}
                      className="grid grid-cols-[1fr_4rem] items-center gap-3 text-sm text-zinc-700"
                    >
                      <span className="flex items-center justify-between">
                        {label as string}
                        <span className="font-mono text-xs text-zinc-500">{value as number}%</span>
                        <input
                          aria-label={`${label} percentage`}
                          type="range"
                          min={0}
                          max={100}
                          value={value as number}
                          onChange={(e) =>
                            (setValue as (n: number) => void)(Number(e.target.value))
                          }
                          className="sr-only"
                        />
                      </span>
                      <input
                        aria-label={`${label} percentage value`}
                        className="h-9 w-16 border border-zinc-200 px-2 text-right text-sm"
                        type="number"
                        min={0}
                        max={100}
                        value={value as number}
                        onChange={(e) => (setValue as (n: number) => void)(Number(e.target.value))}
                      />
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-zinc-500">Mix total: {adults + kids + elders}%</p>
              </fieldset>
              <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
                <div>
                  <label htmlFor="demo-mode" className="text-sm font-medium">
                    Demo Mode (60s EventBridge Alert)
                  </label>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500">
                    Triggers the surplus-check SNS alert in 1 minute for live demos.
                  </p>
                </div>
                <Switch id="demo-mode" checked={demoMode} onCheckedChange={setDemoMode} />
              </div>
              <Button
                type="submit"
                className="mt-1 h-11 w-full rounded-sm bg-amber-600 text-white hover:bg-amber-700"
              >
                Generate Forecast &amp; Schedule <CalendarClock data-icon="inline-end" />
              </Button>
            </form>
          </section>
          <section className="flex flex-col gap-5 lg:col-span-7">
            <div className="flex items-center justify-between border border-zinc-200 bg-white px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center border border-zinc-200 bg-zinc-50">
                  <CloudSun className="text-amber-700" size={19} />
                </span>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Live weather · {city || 'Jabalpur'}
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    10°C <span className="font-normal text-zinc-400">•</span> Cold Evening{' '}
                    <span className="text-amber-700">(+18% Hot Dish Multiplier)</span>
                  </p>
                </div>
              </div>
              <Info size={16} className="hidden text-zinc-400 sm:block" />
            </div>
            <div className="border border-zinc-200 bg-white">
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">
                    02 · Portion forecast
                  </p>
                  <h2 className="font-display mt-1 text-lg font-semibold">Dish breakdown</h2>
                </div>
                <span className="border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">
                  {guests} guests
                </span>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-zinc-200">
                      <TableHead>Dish</TableHead>
                      <TableHead>Base Qty</TableHead>
                      <TableHead>Winter-Adjusted Qty</TableHead>
                      <TableHead className="text-right">Est. Plates</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dishData.map((item) => (
                      <TableRow key={item.dish} className="border-zinc-100">
                        <TableCell className="font-medium text-zinc-900">{item.dish}</TableCell>
                        <TableCell className="text-zinc-500">
                          {Math.ceil((guests * item.base) / 200)} {item.unit}
                        </TableCell>
                        <TableCell className="font-semibold text-amber-700">
                          {Math.ceil((guests * item.base * 1.18) / 200)} {item.unit}
                        </TableCell>
                        <TableCell className="text-right text-zinc-600">
                          {Math.ceil(guests * item.plates)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="border-t border-zinc-200 px-5 py-3 text-xs text-zinc-500">
                Adjusted for a 10°C winter evening and your guest profile.
              </div>
            </div>
            <div className="border border-zinc-200 bg-white p-5">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">
                  03 · Workflow
                </p>
                <h2 className="font-display mt-1 text-lg font-semibold">EventBridge status</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {['Forecast Saved', 'EventBridge Alert Scheduled', 'Surplus Check'].map(
                  (step, index) => (
                    <div
                      key={step}
                      className={`flex items-center gap-2 border p-3 text-xs font-medium ${event && index < 2 ? 'border-emerald-200 text-emerald-700' : 'border-zinc-200 text-zinc-500'}`}
                    >
                      <span
                        className={`grid size-6 shrink-0 place-items-center font-mono text-[10px] ${event && index < 2 ? 'bg-emerald-50' : 'bg-zinc-100'}`}
                      >
                        {event && index < 2 ? <Check size={13} /> : index + 1}
                      </span>
                      {step}
                    </div>
                  ),
                )}
              </div>
              <div className="mt-5 flex flex-col justify-between gap-3 border-t border-zinc-200 pt-5 sm:flex-row sm:items-center">
                <p className="text-sm text-zinc-600">Have extra food after your event?</p>
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger
                    render={
                      <Button
                        disabled={!event}
                        className="rounded-sm bg-zinc-950 text-white hover:bg-zinc-800"
                      />
                    }
                  >
                    Mark Surplus Food <Send data-icon="inline-end" />
                  </DialogTrigger>
                  <DialogContent className="rounded-sm border border-zinc-200 bg-white shadow-none sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle className="font-display text-xl">
                        Rescue your surplus
                      </DialogTitle>
                      <DialogDescription>
                        Share pickup details and registered NGOs nearby will be alerted.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitSurplus} className="flex flex-col gap-4">
                      <label className="text-sm font-medium">
                        Leftover dish summary
                        <Textarea
                          className="mt-1.5 min-h-20 rounded-sm border-zinc-200"
                          value={summary}
                          onChange={(e) => setSummary(e.target.value)}
                          required
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Estimated portions (plates)
                        <input
                          className={inputClass}
                          type="number"
                          min={1}
                          value={portions}
                          onChange={(e) => setPortions(Number(e.target.value))}
                          required
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Pickup deadline
                        <input
                          className={inputClass}
                          type="datetime-local"
                          value={deadline}
                          onChange={(e) => setDeadline(e.target.value)}
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Venue address
                        <input
                          className={inputClass}
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          required
                        />
                      </label>
                      <DialogFooter>
                        <Button
                          type="submit"
                          disabled={saving}
                          className="rounded-sm bg-amber-600 text-white hover:bg-amber-700"
                        >
                          {saving ? 'Sending…' : 'Dispatch NGO alert'}{' '}
                          <Send data-icon="inline-end" />
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
