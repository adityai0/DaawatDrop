'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import { FlatErrorBanner, FlatKpiSkeleton, FlatMapSkeleton } from '@/components/flat-states';
import { getEvents, getNgos, getSurplusBatches } from '@/lib/api';
import { SECONDARY_BTN_CLASS } from '@/lib/styles';
import type { Event, NGO, SurplusBatch } from '@/lib/types';
import { cn } from '@/lib/utils';

const RescueMap = dynamic(() => import('@/components/RescueMap'), {
  ssr: false,
  loading: () => <FlatMapSkeleton className="h-[460px] w-full" />,
});

const DEFAULT_CITY = 'Jabalpur';
const JABALPUR_CENTER = { lat: 23.1686, lng: 79.9339 };

interface LandingContextValue {
  city: string;
  setCity: (city: string) => void;
  events: Event[];
  openBatches: SurplusBatch[];
  claimedBatches: SurplusBatch[];
  ngos: NGO[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  lastSync: string;
  refresh: () => void;
}

const LandingContext = createContext<LandingContextValue | null>(null);

function useLandingData(): LandingContextValue {
  const ctx = useContext(LandingContext);
  if (!ctx) {
    throw new Error('Landing live components must be rendered inside LandingDataProvider');
  }
  return ctx;
}

export function LandingDataProvider({ children }: { children: ReactNode }) {
  const [city, setCity] = useState(DEFAULT_CITY);
  const [events, setEvents] = useState<Event[]>([]);
  const [openBatches, setOpenBatches] = useState<SurplusBatch[]>([]);
  const [claimedBatches, setClaimedBatches] = useState<SurplusBatch[]>([]);
  const [ngos, setNgos] = useState<NGO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastSync, setLastSync] = useState('');

  const fetchAll = useCallback(async (targetCity: string, isManual = false) => {
    if (isManual) setRefreshing(true);
    setError('');
    try {
      const [evts, available, escalated, claimed, ngoList] = await Promise.all([
        getEvents(),
        getSurplusBatches(targetCity, 'AVAILABLE'),
        getSurplusBatches(targetCity, 'ESCALATED'),
        getSurplusBatches(targetCity, 'CLAIMED'),
        getNgos(targetCity),
      ]);
      setEvents(evts);
      setOpenBatches([...available, ...escalated]);
      setClaimedBatches(claimed);
      setNgos(ngoList);
      setLastSync(new Date().toLocaleTimeString([], { hour12: false }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load current figures.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getEvents(),
      getSurplusBatches(city, 'AVAILABLE'),
      getSurplusBatches(city, 'ESCALATED'),
      getSurplusBatches(city, 'CLAIMED'),
      getNgos(city),
    ])
      .then(([evts, available, escalated, claimed, ngoList]) => {
        if (cancelled) return;
        setEvents(evts);
        setOpenBatches([...available, ...escalated]);
        setClaimedBatches(claimed);
        setNgos(ngoList);
        setLastSync(new Date().toLocaleTimeString([], { hour12: false }));
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load current figures.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city]);

  const refresh = useCallback(() => {
    void fetchAll(city, true);
  }, [city, fetchAll]);

  return (
    <LandingContext.Provider
      value={{
        city,
        setCity,
        events,
        openBatches,
        claimedBatches,
        ngos,
        loading,
        refreshing,
        error,
        lastSync,
        refresh,
      }}
    >
      {children}
    </LandingContext.Provider>
  );
}

export function HeroKpiStrip() {
  const { events, openBatches, claimedBatches, ngos, loading, error, refresh } = useLandingData();

  const totalSurplusKg = useMemo(() => {
    const combined = [...openBatches, ...claimedBatches];
    return Number(combined.reduce((sum, b) => sum + b.totalKg, 0).toFixed(1));
  }, [openBatches, claimedBatches]);

  if (loading) {
    return <FlatKpiSkeleton columns={3} />;
  }

  if (error) {
    return <FlatErrorBanner message={error} onRetry={refresh} />;
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="flex min-w-0 flex-col justify-between rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
        <p className="font-mono text-[clamp(1.4rem,2.2vw,2.1rem)] font-semibold leading-none text-[#16A34A]">
          {totalSurplusKg}
        </p>
        <p className="mt-3 font-mono text-[10px] font-medium uppercase leading-snug tracking-[0.16em] text-[#525252] sm:whitespace-nowrap sm:text-[11px]">
          SURPLUS KG
        </p>
      </div>
      <div className="flex min-w-0 flex-col justify-between rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
        <p className="font-mono text-[clamp(1.4rem,2.2vw,2.1rem)] font-semibold leading-none text-[#0A0A0A]">
          {ngos.length}
        </p>
        <p className="mt-3 font-mono text-[10px] font-medium uppercase leading-snug tracking-[0.16em] text-[#525252] sm:whitespace-nowrap sm:text-[11px]">
          VERIFIED NGOS
        </p>
      </div>
      <div className="flex min-w-0 flex-col justify-between rounded-sm border border-[#E0E0E0] bg-white p-4 sm:p-5">
        <p className="font-mono text-[clamp(1.4rem,2.2vw,2.1rem)] font-semibold leading-none text-[#0A0A0A]">
          {events.length}
        </p>
        <p className="mt-3 font-mono text-[10px] font-medium uppercase leading-snug tracking-[0.16em] text-[#525252] sm:whitespace-nowrap sm:text-[11px]">
          LIVE EVENTS
        </p>
      </div>
    </div>
  );
}

export function ImpactMetricsGrid() {
  const { events, openBatches, claimedBatches, ngos, loading, error, refresh } = useLandingData();

  const stats = useMemo(() => {
    const allTracked = [...openBatches, ...claimedBatches];
    const rescuedKg = Number(claimedBatches.reduce((sum, b) => sum + b.totalKg, 0).toFixed(1));
    const totalMeals = allTracked.reduce((sum, b) => sum + b.estimatedServings, 0);
    return { rescuedKg, totalMeals, openCount: openBatches.length };
  }, [openBatches, claimedBatches]);

  if (loading) {
    return <FlatKpiSkeleton columns={4} className="mt-10" />;
  }

  if (error) {
    return <FlatErrorBanner message={error} onRetry={refresh} className="mt-10" />;
  }

  return (
    <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-6 sm:p-7">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
          MEALS TRACKED
        </p>
        <p className="mt-3 font-mono text-[clamp(1.75rem,2.8vw,2.75rem)] font-semibold leading-none text-[#16A34A]">
          {stats.totalMeals}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-[#666666]">
          Estimated portions across active and claimed pickups.
        </p>
      </div>
      <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-6 sm:p-7">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
          KG RESCUED
        </p>
        <p className="mt-3 font-mono text-[clamp(1.75rem,2.8vw,2.75rem)] font-semibold leading-none text-[#0A0A0A]">
          {stats.rescuedKg}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-[#666666]">
          Surplus food claimed by verified NGO partners.
        </p>
      </div>
      <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-6 sm:p-7">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
          OPEN PICKUPS
        </p>
        <p className="mt-3 font-mono text-[clamp(1.75rem,2.8vw,2.75rem)] font-semibold leading-none text-[#0A0A0A]">
          {stats.openCount}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-[#666666]">
          Batches currently waiting for a volunteer team.
        </p>
      </div>
      <div className="min-w-0 rounded-sm border border-[#E0E0E0] bg-white p-6 sm:p-7">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
          LOCAL REACH
        </p>
        <p className="mt-3 font-mono text-[clamp(1.75rem,2.8vw,2.75rem)] font-semibold leading-none text-[#0A0A0A]">
          {ngos.length + events.length}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-[#666666]">
          Combined partner NGOs and active event venues.
        </p>
      </div>
    </div>
  );
}

export function LiveRescueMapSection() {
  const {
    city,
    setCity,
    events,
    openBatches,
    ngos,
    loading,
    refreshing,
    error,
    lastSync,
    refresh,
  } = useLandingData();

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] pb-5 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
            LIVE RESCUE MAP
          </p>
          <h2 className="mt-3 text-[clamp(1.75rem,3.4vw,2.85rem)] font-semibold leading-[1.12] tracking-[0.005em] text-[#0A0A0A]">
            Venues and NGOs around {city}.
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-9 items-center gap-2 rounded-sm border border-[#D4D4D8] bg-white px-3">
            <MapPin size={14} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
            <input
              aria-label="Filter city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-28 bg-transparent font-mono text-xs leading-none text-[#0A0A0A] outline-none"
              placeholder="City"
            />
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className={cn(SECONDARY_BTN_CLASS, 'h-9 px-3 font-mono text-xs disabled:opacity-50')}
          >
            <RefreshCw
              size={13}
              strokeWidth={1.6}
              className={cn(refreshing && 'animate-spin text-[#2563EB]')}
            />
            Refresh
            {lastSync && <span className="text-[10px] text-[#666666]">{lastSync}</span>}
          </button>
          <Link href="/claim" className={cn(SECONDARY_BTN_CLASS, 'h-9 px-3.5 text-xs')}>
            View Open Pickups
          </Link>
        </div>
      </div>

      {error && <FlatErrorBanner message={error} onRetry={refresh} className="mt-6" />}

      <div className="mt-6">
        {loading ? (
          <FlatMapSkeleton className="h-[460px] w-full rounded-sm border-[#E5E5E5]" />
        ) : (
          <RescueMap
            events={events}
            batches={openBatches}
            ngos={ngos}
            loading={loading}
            center={JABALPUR_CENTER}
            zoom={13}
            fitToPins={false}
            showControls={true}
            showLegend={true}
            className="h-[460px] w-full"
          />
        )}
      </div>
    </div>
  );
}
