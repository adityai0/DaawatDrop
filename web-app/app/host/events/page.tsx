'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { CalendarDays, Pencil, Plus, RefreshCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import {
  FlatEmptyState,
  FlatErrorBanner,
  FlatMapSkeleton,
  FlatTableSkeleton,
} from '@/components/flat-states';
import { createEvent, deleteEvent, getEvents, updateEvent } from '@/lib/api';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import type { Event, GeoPoint, PlannedFoodItem } from '@/lib/types';
import { cn } from '@/lib/utils';

const LocationPickerMap = dynamic(() => import('@/components/LocationPickerMap'), {
  ssr: false,
  loading: () => <FlatMapSkeleton className="h-[260px] w-full rounded-sm border-[#E5E5E5]" />,
});

const DEFAULT_PLANNED_ITEMS: PlannedFoodItem[] = [
  { name: 'Dal Makhani', preparedKg: 40, isVeg: true },
  { name: 'Paneer Butter Masala', preparedKg: 35, isVeg: true },
  { name: 'Jeera Rice', preparedKg: 45, isVeg: true },
];

interface EventFormState {
  name: string;
  venue: string;
  city: string;
  lat: string;
  lng: string;
  expectedHeadcount: string;
  actualHeadcount: string;
  tempC: string;
  plannedItems: PlannedFoodItem[];
}

function toFormState(evt?: Event): EventFormState {
  if (!evt) {
    return {
      name: '',
      venue: '',
      city: 'Jabalpur',
      lat: '23.1686',
      lng: '79.9339',
      expectedHeadcount: '300',
      actualHeadcount: '240',
      tempC: '10',
      plannedItems: DEFAULT_PLANNED_ITEMS.map((item) => ({ ...item })),
    };
  }
  return {
    name: evt.name,
    venue: evt.venue,
    city: evt.city,
    lat: String(evt.location.lat),
    lng: String(evt.location.lng),
    expectedHeadcount: String(evt.expectedHeadcount),
    actualHeadcount: evt.actualHeadcount !== undefined ? String(evt.actualHeadcount) : '',
    tempC: evt.tempC !== undefined ? String(evt.tempC) : '12',
    plannedItems: evt.plannedItems.map((item) => ({ ...item })),
  };
}

function HostEventsCrudContent() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormState>(() => toFormState());
  const [saving, setSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await getEvents();
      setEvents(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getEvents()
      .then((list) => {
        if (cancelled) return;
        setEvents(list);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load events.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(toFormState());
    setModalOpen(true);
    setError('');
  };

  const openEditModal = (evt: Event) => {
    setEditingId(evt.eventId);
    setForm(toFormState(evt));
    setModalOpen(true);
    setError('');
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const payload = {
      name: form.name.trim(),
      venue: form.venue.trim(),
      city: form.city.trim(),
      location: { lat: Number(form.lat), lng: Number(form.lng) },
      expectedHeadcount: Number(form.expectedHeadcount),
      ...(form.actualHeadcount.trim() !== ''
        ? { actualHeadcount: Number(form.actualHeadcount) }
        : {}),
      ...(form.tempC.trim() !== '' ? { tempC: Number(form.tempC) } : {}),
      plannedItems: form.plannedItems.filter((item) => item.name.trim().length > 0),
    };

    try {
      if (editingId) {
        const { event } = await updateEvent(editingId, payload);
        setEvents((prev) => prev.map((item) => (item.eventId === editingId ? event : item)));
        setNotice(`Updated event "${event.name}"`);
      } else {
        const { event } = await createEvent(payload);
        setEvents((prev) => [event, ...prev]);
        setNotice(`Created event "${event.name}"`);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (eventId: string) => {
    setDeleting(true);
    setError('');
    setNotice('');
    try {
      await deleteEvent(eventId);
      setEvents((prev) => prev.filter((item) => item.eventId !== eventId));
      setConfirmDeleteId(null);
      setNotice('Event removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event.');
    } finally {
      setDeleting(false);
    }
  };

  const updateDishRow = (index: number, patch: Partial<PlannedFoodItem>) => {
    setForm((prev) => ({
      ...prev,
      plannedItems: prev.plannedItems.map((item, idx) =>
        idx === index ? { ...item, ...patch } : item,
      ),
    }));
  };

  const addDishRow = () => {
    setForm((prev) => ({
      ...prev,
      plannedItems: [...prev.plannedItems, { name: '', preparedKg: 25, isVeg: true }],
    }));
  };

  const removeDishRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      plannedItems: prev.plannedItems.filter((_, idx) => idx !== index),
    }));
  };

  const inputClass =
    'mt-1 h-9 w-full rounded-sm border border-[#D4D4D8] bg-white px-2.5 text-sm text-[#0A0A0A] outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20';

  return (
    <div className="w-full bg-white text-[#0A0A0A]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
            01 / EVENTS DIRECTORY
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
            Wedding Events
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#525252]">
            Create, edit, or remove events and open any venue to forecast surplus food.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadEvents()}
            className={cn(
              SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-3.5 font-mono text-xs',
            )}
          >
            <RefreshCw size={13} strokeWidth={1.6} /> Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className={cn(
              PRIMARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs',
            )}
          >
            <Plus size={14} strokeWidth={1.75} /> New Event
          </button>
        </div>
      </div>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <FlatErrorBanner message={error} onRetry={() => void loadEvents()} className="mb-5" />
        )}
        {notice && (
          <div className="mb-5 rounded-sm border border-[#16A34A]/35 bg-[#F0FDF4] px-4 py-3.5 font-mono text-xs text-[#14532D]">
            {notice}
          </div>
        )}

        {loading ? (
          <FlatTableSkeleton rows={5} columns={6} />
        ) : events.length === 0 ? (
          <FlatEmptyState
            icon={CalendarDays}
            kicker="NO EVENTS"
            title="No events registered yet"
            description="Add an event with planned dish weights and guest count to start estimating surplus."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className={cn(
                  PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs',
                )}
              >
                <Plus size={14} strokeWidth={1.75} /> New Event
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-sm border border-[#E0E0E0] bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-[0.14em] text-[#525252]">
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Venue &amp; City</th>
                  <th className="px-4 py-3">Headcount</th>
                  <th className="px-4 py-3">Temp</th>
                  <th className="px-4 py-3">Dishes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {events.map((evt) => (
                  <tr key={evt.eventId} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0A0A0A]">{evt.name}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[#0A0A0A]">{evt.venue}</p>
                      <p className="font-mono text-[11px] text-[#666666]">{evt.city}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#0A0A0A]">
                      {evt.actualHeadcount ?? evt.expectedHeadcount} / {evt.expectedHeadcount}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {evt.tempC !== undefined ? (
                        <span
                          className={
                            evt.tempC < 12 ? 'font-semibold text-[#16A34A]' : 'text-[#525252]'
                          }
                        >
                          {evt.tempC}°C
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#525252]">
                      {evt.plannedItems.length}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/host/${encodeURIComponent(evt.eventId)}`}
                          className={cn(
                            PRIMARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1.5 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          <SlidersHorizontal size={12} strokeWidth={1.6} />
                          Manage Event
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(evt)}
                          aria-label={`Edit ${evt.name}`}
                          className={cn(
                            SECONDARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          <Pencil size={12} strokeWidth={1.6} />
                          Edit
                        </button>
                        {confirmDeleteId === evt.eventId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDelete(evt.eventId)}
                              className="inline-flex h-8 cursor-pointer items-center justify-center rounded-sm border border-rose-700 bg-rose-700 px-3 font-mono text-[11px] font-bold leading-none tracking-[0.04em] text-white whitespace-nowrap transition-colors hover:border-rose-800 hover:bg-rose-800"
                            >
                              {deleting ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className={cn(
                                SECONDARY_BTN_CLASS,
                                'h-8 px-2 font-mono text-[11px]',
                              )}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(evt.eventId)}
                            aria-label={`Delete ${evt.name}`}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-[#D4D4D8] bg-white font-mono text-[11px] text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-50"
                          >
                            <Trash2 size={13} strokeWidth={1.6} className="shrink-0" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Event' : 'Create Event'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm border border-[#D4D4D8] bg-white">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-3.5">
              <span className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-[#0A0A0A]">
                {editingId ? 'EDIT EVENT' : 'REGISTER NEW EVENT'}
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className={cn(SECONDARY_BTN_CLASS, 'size-8 p-0')}
              >
                <X size={15} strokeWidth={1.6} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Event Name
                  <input
                    className={inputClass}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Venue
                  <input
                    className={inputClass}
                    value={form.venue}
                    onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
                    required
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="text-xs font-medium text-[#0A0A0A]">
                  City
                  <input
                    className={inputClass}
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Expected Guests
                  <input
                    type="number"
                    min={1}
                    className={`${inputClass} font-mono`}
                    value={form.expectedHeadcount}
                    onChange={(e) => setForm((f) => ({ ...f, expectedHeadcount: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Actual Guests
                  <input
                    type="number"
                    min={0}
                    className={`${inputClass} font-mono`}
                    value={form.actualHeadcount}
                    onChange={(e) => setForm((f) => ({ ...f, actualHeadcount: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Temp (°C)
                  <input
                    type="number"
                    className={`${inputClass} font-mono`}
                    value={form.tempC}
                    onChange={(e) => setForm((f) => ({ ...f, tempC: e.target.value }))}
                  />
                </label>
              </div>

              <LocationPickerMap
                value={{
                  lat:
                    form.lat.trim() !== '' && Number.isFinite(Number(form.lat))
                      ? Number(form.lat)
                      : 23.1686,
                  lng:
                    form.lng.trim() !== '' && Number.isFinite(Number(form.lng))
                      ? Number(form.lng)
                      : 79.9339,
                }}
                onChange={(point: GeoPoint) =>
                  setForm((f) => ({
                    ...f,
                    lat: point.lat.toFixed(5),
                    lng: point.lng.toFixed(5),
                  }))
                }
                pinLabel="VENUE"
                pinColor="#16A34A"
              />

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Latitude
                  <input
                    type="number"
                    step="any"
                    className={`${inputClass} font-mono`}
                    value={form.lat}
                    onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Longitude
                  <input
                    type="number"
                    step="any"
                    className={`${inputClass} font-mono`}
                    value={form.lng}
                    onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
                    required
                  />
                </label>
              </div>

              <div className="rounded-sm border border-[#E0E0E0] bg-[#FAFAFA] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0A0A0A]">
                    PLANNED MENU ITEMS
                  </span>
                  <button
                    type="button"
                    onClick={addDishRow}
                    className={cn(SECONDARY_BTN_CLASS, 'h-7 px-2.5 font-mono text-[11px]')}
                  >
                    + Add Dish
                  </button>
                </div>
                <div className="space-y-2">
                  {form.plannedItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-2">
                      <input
                        placeholder="Dish name"
                        value={item.name}
                        onChange={(e) => updateDishRow(idx, { name: e.target.value })}
                        className="col-span-6 h-8 rounded-sm border border-[#D4D4D8] bg-white px-2 text-xs text-[#0A0A0A] outline-none focus:border-[#2563EB]"
                        required
                      />
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        aria-label="Prepared kg"
                        value={item.preparedKg}
                        onChange={(e) => updateDishRow(idx, { preparedKg: Number(e.target.value) })}
                        className="col-span-3 h-8 rounded-sm border border-[#D4D4D8] bg-white px-2 text-right font-mono text-xs text-[#0A0A0A] outline-none focus:border-[#2563EB]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => updateDishRow(idx, { isVeg: !item.isVeg })}
                        className="col-span-2 inline-flex h-8 cursor-pointer items-center justify-center rounded-sm border border-[#D4D4D8] bg-white px-2 font-mono text-[10px] font-bold uppercase leading-none tracking-[0.08em] text-[#0A0A0A] whitespace-nowrap transition-colors hover:border-[#A1A1AA] hover:bg-[#FAFAFA]"
                      >
                        {item.isVeg ? 'VEG' : 'NON-VEG'}
                      </button>
                      <button
                        type="button"
                        disabled={form.plannedItems.length <= 1}
                        onClick={() => removeDishRow(idx)}
                        aria-label="Remove dish"
                        className="col-span-1 grid h-8 place-items-center rounded-sm border border-[#D4D4D8] bg-white text-rose-700 disabled:opacity-30"
                      >
                        <X size={12} strokeWidth={1.6} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#EAEAEA] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className={cn(SECONDARY_BTN_CLASS, 'h-9 px-4 font-mono text-xs')}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={cn(
                    PRIMARY_BTN_CLASS,
                    'h-9 px-5 font-mono text-xs uppercase disabled:opacity-50',
                  )}
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HostEventsCrudPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 py-6 sm:px-6 lg:px-10">
          <FlatTableSkeleton rows={5} columns={6} />
        </div>
      }
    >
      <HostEventsCrudContent />
    </Suspense>
  );
}
