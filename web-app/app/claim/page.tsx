'use client';

import { useEffect, useState } from 'react';
import { SiteHeader } from '@/components/site-header';
import { claimPickup, getEvents } from '@/lib/api';
import type { DawatEvent } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { HandHeart, MapPin, PackageCheck, Timer } from 'lucide-react';

type FeedFilter = 'All' | 'Available' | 'Claimed';

export default function ClaimPage() {
  const [events, setEvents] = useState<DawatEvent[]>([]);
  const [filter, setFilter] = useState<FeedFilter>('All');
  const [ngoName, setNgoName] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getEvents().then(setEvents);
  }, []);

  const filtered = events.filter(
    (event) =>
      filter === 'All' ||
      (filter === 'Available' ? event.status === 'available' : event.status === 'claimed'),
  );

  const handleClaim = async (eventId: string) => {
    if (!ngoName.trim()) return;
    setLoading(true);
    const result = await claimPickup(eventId, ngoName.trim());
    if (result.ok) {
      setEvents((current) =>
        current.map((event) =>
          event.id === eventId ? { ...event, status: 'claimed', ngoName: ngoName.trim() } : event,
        ),
      );
      setConfirmation(`Pickup confirmed for ${ngoName.trim()}. Please coordinate with the host.`);
      setSelectedId(null);
      setNgoName('');
    }
    setLoading(false);
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-5 border-b border-zinc-200 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">
              Community rescue network
            </p>
            <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Surplus Food Rescue Feed
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600">
              Freshly prepared winter event food, ready for a timely pickup in your neighborhood.
            </p>
          </div>
          <div className="flex items-center gap-2 border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-600">
            <HandHeart size={16} className="text-emerald-700" /> Rescue near you
          </div>
        </div>
        {confirmation && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2 border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-800"
          >
            <PackageCheck size={17} />
            {confirmation}
          </div>
        )}
        <div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold">Available pickups</h2>
            <p className="mt-1 text-xs text-zinc-500">
              {events.filter((e) => e.status === 'available').length} opportunities in the network
            </p>
          </div>
          <div
            className="flex border border-zinc-200 bg-white p-1"
            role="group"
            aria-label="Filter surplus listings"
          >
            {(['All', 'Available', 'Claimed'] as FeedFilter[]).map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                aria-pressed={filter === item}
                className={`rounded-sm px-3 py-2 text-xs font-medium ${filter === item ? 'bg-zinc-950 text-white' : 'text-zinc-600 hover:bg-zinc-100'}`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <section aria-label="Surplus listings" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((event) => (
            <article key={event.id} className="flex flex-col border border-zinc-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <Badge
                  className={
                    event.status === 'available'
                      ? 'rounded-sm border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50'
                      : 'rounded-sm border border-zinc-200 bg-zinc-100 text-zinc-600 hover:bg-zinc-100'
                  }
                  variant="outline"
                >
                  {event.status === 'available' ? 'SURPLUS AVAILABLE' : 'CLAIMED'}
                </Badge>
                <span className="text-xs text-zinc-400">{event.city}</span>
              </div>
              <h3 className="font-display mt-5 text-lg font-semibold leading-snug">
                {event.title}{' '}
                <span className="font-sans font-normal text-zinc-500">· {event.city}</span>
              </h3>
              <p className="mt-2 min-h-10 text-sm leading-5 text-zinc-600">
                {event.surplus?.summary ?? 'Freshly prepared winter event meal'}
              </p>
              <div className="mt-5 flex items-end justify-between border-y border-zinc-200 py-4">
                <div>
                  <p className="font-display text-3xl font-semibold tracking-tight">
                    {event.surplus?.portions ?? 30}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">Plates available</p>
                </div>
                <div className="flex flex-col gap-2 text-xs text-zinc-600">
                  <span className="flex items-center gap-1.5">
                    <Timer size={14} className="text-amber-700" />
                    {event.surplus?.pickupDeadline ?? 'Today, 10:00 PM'}
                  </span>
                  <span className="flex max-w-40 items-start gap-1.5">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-zinc-400" />
                    {event.surplus?.address ?? `${event.city} venue`}
                  </span>
                </div>
              </div>
              {event.status === 'available' ? (
                <Dialog
                  open={selectedId === event.id}
                  onOpenChange={(open) => setSelectedId(open ? event.id : null)}
                >
                  <DialogTrigger
                    render={
                      <Button className="mt-4 w-full rounded-sm bg-amber-600 text-white hover:bg-amber-700" />
                    }
                  >
                    Claim Pickup <HandHeart data-icon="inline-end" />
                  </DialogTrigger>
                  <DialogContent className="rounded-sm border border-zinc-200 bg-white shadow-none sm:max-w-sm">
                    <DialogHeader>
                      <DialogTitle className="font-display">Claim this pickup</DialogTitle>
                      <DialogDescription>
                        Enter your NGO or community organization name to reserve these plates.
                      </DialogDescription>
                    </DialogHeader>
                    <label className="text-sm font-medium">
                      NGO name
                      <input
                        className="mt-1.5 h-10 w-full border border-zinc-200 px-3 text-sm outline-none focus:border-amber-600"
                        value={ngoName}
                        onChange={(e) => setNgoName(e.target.value)}
                        placeholder="Organization name"
                      />
                    </label>
                    <DialogFooter>
                      <Button
                        disabled={!ngoName.trim() || loading}
                        onClick={() => handleClaim(event.id)}
                        className="rounded-sm bg-amber-600 text-white hover:bg-amber-700"
                      >
                        {loading ? 'Confirming…' : 'Confirm pickup'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              ) : (
                <Button
                  disabled
                  className="mt-4 w-full rounded-sm border border-zinc-200 bg-zinc-100 text-zinc-500 shadow-none"
                >
                  Claimed by {event.ngoName ?? 'a local NGO'}
                </Button>
              )}
            </article>
          ))}
        </section>
        {filtered.length === 0 && (
          <div className="border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
            No listings match this filter yet.
          </div>
        )}
        <div className="mt-10 flex items-start gap-3 border border-zinc-200 bg-white p-4 text-sm text-zinc-600">
          <HandHeart className="mt-0.5 shrink-0 text-emerald-700" size={18} />
          <p>
            <span className="font-semibold text-zinc-900">Pickup etiquette.</span> Coordinate
            arrival with the host, bring clean food-safe containers, and collect before the listed
            deadline.
          </p>
        </div>
      </main>
    </>
  );
}
