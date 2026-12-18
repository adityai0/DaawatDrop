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
import { Building2, CalendarDays, MapPin, Package, RefreshCw, Utensils } from 'lucide-react';
import { NgoTierBadge, StatusBadge } from '@/components/status-badge';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { BatchGridSkeleton, KpiStripSkeleton, MapSkeleton } from '@/components/ui/skeletons';
import { getEvents, getNgos, getSurplusBatches } from '@/lib/api';
import type { Event, NGO, SurplusBatch, SurplusBatchStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const RescueMap = dynamic(() => import('@/components/RescueMap'), {
  ssr: false,
  loading: () => <MapSkeleton className="h-[400px] w-full" />,
});

const STATUS_FILTERS: SurplusBatchStatus[] = ['AVAILABLE', 'ESCALATED', 'CLAIMED', 'EXPIRED'];
const DEFAULT_CITY = 'Jabalpur';

interface LandingContextValue {
  city: string;
  setCity: (city: string) => void;
  statusFilter: SurplusBatchStatus;
  setStatusFilter: (status: SurplusBatchStatus) => void;
  events: Event[];
  batches: SurplusBatch[];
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
  const [statusFilter, setStatusFilter] = useState<SurplusBatchStatus>('AVAILABLE');
  const [events, setEvents] = useState<Event[]>([]);
  const [batches, setBatches] = useState<SurplusBatch[]>([]);
  const [ngos, setNgos] = useState<NGO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastSync, setLastSync] = useState('');

  const fetchAll = useCallback(
    async (targetCity: string, targetStatus: SurplusBatchStatus, isManual = false) => {
      if (isManual) setRefreshing(true);
      setError('');
      try {
        const [evts, batchList, ngoList] = await Promise.all([
          getEvents(),
          getSurplusBatches(targetCity, targetStatus),
          getNgos(targetCity),
        ]);
        setEvents(evts);
        setBatches(batchList);
        setNgos(ngoList);
        setLastSync(new Date().toLocaleTimeString([], { hour12: false }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load live rescue data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([getEvents(), getSurplusBatches(city, statusFilter), getNgos(city)])
      .then(([evts, batchList, ngoList]) => {
        if (cancelled) return;
        setEvents(evts);
        setBatches(batchList);
        setNgos(ngoList);
        setLastSync(new Date().toLocaleTimeString([], { hour12: false }));
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load live rescue data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city, statusFilter]);

  const refresh = useCallback(() => {
    void fetchAll(city, statusFilter, true);
  }, [city, statusFilter, fetchAll]);

  return (
    <LandingContext.Provider
      value={{
        city,
        setCity,
        statusFilter,
        setStatusFilter,
        events,
        batches,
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
  const { events, batches, ngos, loading, error, refresh } = useLandingData();

  const totalKg = useMemo(
    () => Number(batches.reduce((sum, b) => sum + b.totalKg, 0).toFixed(1)),
    [batches],
  );

  if (loading) {
    return <KpiStripSkeleton columns={3} className="mt-10" />;
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={refresh} className="mt-10" />;
  }

  return (
    <div className="mt-10 grid grid-cols-3 divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]">
      <div className="p-4 sm:p-5">
        <p className="font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#141815]">
          {totalKg}
        </p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-[#526057]">
          ACTIVE SURPLUS KG
        </p>
      </div>
      <div className="p-4 sm:p-5">
        <p className="font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#141815]">
          {ngos.length}
        </p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-[#526057]">
          VERIFIED NGOS
        </p>
      </div>
      <div className="p-4 sm:p-5">
        <p className="font-mono text-[clamp(1.5rem,2.5vw,2.5rem)] font-semibold leading-none text-[#14532D]">
          {events.length}
        </p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-[#526057]">
          LIVE EVENTS
        </p>
      </div>
    </div>
  );
}

export function HeroRescueMap() {
  const { city, events, batches, ngos, loading } = useLandingData();

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
          LIVE GEOSPATIAL GRID · {city.toUpperCase()}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#14532D]">
          <span className="size-1.5 animate-pulse rounded-full bg-[#14532D]" />
          OPENSTREETMAP · MONO
        </span>
      </div>

      {loading ? (
        <MapSkeleton className="h-[400px] w-full" />
      ) : (
        <RescueMap
          events={events}
          batches={batches}
          ngos={ngos}
          loading={loading}
          className="h-[400px] w-full"
        />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-[#E2EBE5] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-[10px] uppercase tracking-wider text-[#526057]">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 bg-[#141815]" /> Event Venue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 bg-[#14532D]" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 bg-amber-700" /> Escalated
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rotate-45 bg-[#14532D]" /> Primary NGO
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rotate-45 bg-[#526057]" /> Backup NGO
        </span>
      </div>
    </>
  );
}

export function ImpactLiveFeed() {
  const {
    city,
    setCity,
    statusFilter,
    setStatusFilter,
    events,
    batches,
    ngos,
    loading,
    refreshing,
    error,
    lastSync,
    refresh,
  } = useLandingData();

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div
          className="inline-flex flex-wrap divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]"
          role="group"
          aria-label="Surplus status filter"
        >
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                aria-pressed={active}
                className={cn(
                  'px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors',
                  active
                    ? 'bg-[#14532D] text-[#F9FCFA]'
                    : 'bg-[#FFFFFF] text-[#526057] hover:bg-[#F9FCFA] hover:text-[#141815]',
                )}
              >
                {status}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-3 py-1.5">
            <MapPin size={14} strokeWidth={1.75} className="text-[#14532D]" />
            <input
              aria-label="Filter city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-24 bg-transparent font-mono text-xs text-[#141815] outline-none"
              placeholder="City"
            />
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-2 px-3 font-mono text-xs disabled:opacity-50',
            )}
          >
            <RefreshCw
              size={13}
              strokeWidth={1.75}
              className={cn(refreshing && 'animate-spin text-[#14532D]')}
            />
            Refresh
            {lastSync && <span className="text-[10px] text-[#526057]">{lastSync}</span>}
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={refresh} className="mt-6" />}

      {/* Live Surplus Batches Grid */}
      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
            SURPLUS BATCHES ({batches.length})
          </h3>
          <Link
            href="/claim"
            className="font-mono text-xs font-medium text-[#14532D] hover:underline"
          >
            All Pickups →
          </Link>
        </div>

        {loading ? (
          <BatchGridSkeleton count={3} />
        ) : batches.length === 0 ? (
          <EmptyState
            icon={Package}
            kicker={`GSI1 · CITY#${city.toUpperCase()}#${statusFilter}`}
            title={`No ${statusFilter.toLowerCase()} batches in ${city}`}
            description="Trigger a surplus pickup from a Host Console or switch status filters to inspect live DynamoDB records."
            action={
              <Link
                href="/host/events"
                className={cn(
                  BRAND_PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center px-4 font-mono text-xs',
                )}
              >
                Open Events Console →
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {batches.map((batch) => (
              <article
                key={batch.batchId}
                className="flex flex-col justify-between border border-[#E2EBE5] bg-[#FFFFFF] p-4 sm:p-5 lg:p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={batch.status} />
                    <span className="font-mono text-xs font-semibold text-[#141815]">
                      {batch.totalKg} kg · {batch.estimatedServings} meals
                    </span>
                  </div>
                  <h4 className="mt-4 text-lg font-semibold tracking-tight text-[#141815]">
                    {batch.venue}
                  </h4>
                  <p className="mt-1 font-mono text-[11px] text-[#526057]">{batch.batchId}</p>
                  {batch.claimedByNgoName && (
                    <p className="mt-2 border-l-2 border-[#14532D] pl-2.5 font-mono text-xs text-[#141815]">
                      Claimed by: {batch.claimedByNgoName}
                    </p>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#E2EBE5] pt-4">
                  <Link
                    href={`/claim/${encodeURIComponent(batch.batchId)}`}
                    className={cn(
                      BRAND_PRIMARY_BTN_CLASS,
                      'inline-flex h-9 items-center justify-center px-3 font-mono text-xs',
                    )}
                  >
                    Claim Portal →
                  </Link>
                  <Link
                    href={`/host/${encodeURIComponent(batch.eventId)}`}
                    className={cn(
                      BRAND_SECONDARY_BTN_CLASS,
                      'inline-flex h-9 items-center justify-center px-3 font-mono text-xs',
                    )}
                  >
                    Host Console
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Active Events & Partner NGOs Split */}
      <div className="mt-10 grid grid-cols-1 divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="p-4 sm:p-5 lg:col-span-7 lg:p-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
              ACTIVE EVENTS ({events.length})
            </h3>
            <Link
              href="/host/events"
              className="font-mono text-xs font-medium text-[#14532D] hover:underline"
            >
              Manage Events →
            </Link>
          </div>

          {loading ? (
            <BatchGridSkeleton count={2} className="lg:grid-cols-2" />
          ) : events.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              kicker="NO EVENTS"
              title="No active wedding events"
              description="Register an event in the Host Console to start live surplus portion forecasting."
              action={
                <Link
                  href="/host/events"
                  className={cn(
                    BRAND_PRIMARY_BTN_CLASS,
                    'inline-flex h-9 items-center px-4 font-mono text-xs',
                  )}
                >
                  + Create Event
                </Link>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {events.map((evt) => (
                <Link
                  key={evt.eventId}
                  href={`/host/${encodeURIComponent(evt.eventId)}`}
                  className="group border border-[#E2EBE5] bg-[#F9FCFA] p-4 transition-colors hover:border-[#14532D]"
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-semibold text-[#14532D]">{evt.city}</span>
                    <span className="text-[#526057]">
                      {evt.tempC !== undefined ? `${evt.tempC}°C` : '—'}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold text-[#141815] group-hover:text-[#14532D]">
                    {evt.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#526057]">{evt.venue}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E2EBE5] pt-2.5 font-mono text-[11px] text-[#526057]">
                    <span className="inline-flex items-center gap-1">
                      <Utensils size={12} strokeWidth={1.75} />
                      {evt.actualHeadcount ?? evt.expectedHeadcount}/{evt.expectedHeadcount}
                    </span>
                    <span className="font-semibold text-[#141815]">Console →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 lg:col-span-5 lg:p-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
              VERIFIED NGOS · {city.toUpperCase()}
            </h3>
            <Link
              href="/host/ngos"
              className="font-mono text-xs font-medium text-[#14532D] hover:underline"
            >
              Directory →
            </Link>
          </div>

          {loading ? (
            <BatchGridSkeleton count={1} className="md:grid-cols-1 lg:grid-cols-1" />
          ) : ngos.length === 0 ? (
            <EmptyState
              icon={Building2}
              kicker="NO NGOS"
              title={`No NGOs registered in ${city}`}
              description="Register PRIMARY or BACKUP NGO partners so SES & SNS alerts reach nearby volunteers."
              action={
                <Link
                  href="/host/ngos"
                  className={cn(
                    BRAND_PRIMARY_BTN_CLASS,
                    'inline-flex h-9 items-center px-4 font-mono text-xs',
                  )}
                >
                  + Register NGO
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[#E2EBE5] border border-[#E2EBE5] bg-[#F9FCFA]">
              {ngos.map((ngo) => (
                <div
                  key={ngo.ngoId}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#141815]">{ngo.name}</p>
                    <p className="font-mono text-[11px] text-[#526057]">{ngo.contactPhone}</p>
                  </div>
                  <NgoTierBadge tier={ngo.tier} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
