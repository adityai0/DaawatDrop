'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { CalendarDays, Pencil, Plus, RefreshCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { TableSkeleton } from '@/components/ui/skeletons';
import { createEvent, deleteEvent, getEvents, updateEvent } from '@/lib/api';
import type { Event, PlannedFoodItem } from '@/lib/types';
import { cn } from '@/lib/utils';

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
        setNotice(`200 OK · Updated event "${event.name}"`);
      } else {
        const { event } = await createEvent(payload);
        setEvents((prev) => [event, ...prev]);
        setNotice(`201 CREATED · Created event "${event.name}"`);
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
      setNotice(`200 OK · Deleted event ${eventId}`);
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
    'mt-1 h-9 w-full rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 text-sm text-[#141815] outline-none focus:border-[#14532D]';

  return (
    <div className="w-full">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
            01 / EVENTS CRUD
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
            Wedding Events Directory
          </h1>
          <p className="mt-1 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
            Create, edit, or delete wedding events and launch live surplus forecasting per venue.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadEvents()}
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-3.5 font-mono text-xs',
            )}
          >
            <RefreshCw size={13} strokeWidth={1.75} /> Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className={cn(
              BRAND_PRIMARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs',
            )}
          >
            <Plus size={14} strokeWidth={1.75} /> + New Event
          </button>
        </div>
      </div>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {error && (
          <ErrorBanner message={error} onRetry={() => void loadEvents()} className="mb-5" />
        )}
        {notice && (
          <div className="mb-5 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-4 py-3 font-mono text-xs text-[#14532D]">
            {notice}
          </div>
        )}

        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            kicker="NO EVENTS"
            title="No wedding events in DynamoDB"
            description="Register a wedding event with planned dish weights and headcount to start forecasting surplus."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className={cn(
                  BRAND_PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs',
                )}
              >
                <Plus size={14} strokeWidth={1.75} /> + New Event
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto border border-[#E2EBE5] bg-[#FFFFFF]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2EBE5] bg-[#EDF5F0] font-mono text-[11px] uppercase tracking-wider text-[#526057]">
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Venue &amp; City</th>
                  <th className="px-4 py-3">Headcount</th>
                  <th className="px-4 py-3">Temp</th>
                  <th className="px-4 py-3">Dishes</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EBE5]">
                {events.map((evt) => (
                  <tr key={evt.eventId} className="hover:bg-[#F9FCFA]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#141815]">{evt.name}</p>
                      <p className="font-mono text-[11px] text-[#526057]">{evt.eventId}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[#141815]">{evt.venue}</p>
                      <p className="font-mono text-[11px] text-[#526057]">{evt.city}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#141815]">
                      {evt.actualHeadcount ?? evt.expectedHeadcount} / {evt.expectedHeadcount}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {evt.tempC !== undefined ? (
                        <span
                          className={
                            evt.tempC < 12 ? 'font-semibold text-[#14532D]' : 'text-[#526057]'
                          }
                        >
                          {evt.tempC}°C
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#526057]">
                      {evt.plannedItems.length}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/host/${encodeURIComponent(evt.eventId)}`}
                          className={cn(
                            BRAND_PRIMARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          <SlidersHorizontal size={12} strokeWidth={1.75} />
                          Manage Surplus
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(evt)}
                          aria-label={`Edit ${evt.name}`}
                          className={cn(
                            BRAND_SECONDARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          <Pencil size={12} strokeWidth={1.75} />
                          Edit
                        </button>
                        {confirmDeleteId === evt.eventId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDelete(evt.eventId)}
                              className="inline-flex h-8 items-center rounded-sm border border-rose-800/30 bg-rose-700 px-2.5 font-mono text-[11px] font-semibold text-[#F9FCFA] hover:bg-rose-800"
                            >
                              {deleting ? '…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className={cn(
                                BRAND_SECONDARY_BTN_CLASS,
                                'inline-flex h-8 items-center px-2 font-mono text-[11px]',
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
                            className="inline-flex h-8 items-center rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 font-mono text-[11px] text-rose-800 hover:bg-rose-50"
                          >
                            <Trash2 size={12} strokeWidth={1.75} />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141815]/25 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Event' : 'Create Event'}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] shadow-md">
            <div className="flex items-center justify-between border-b border-[#E2EBE5] bg-[#EDF5F0] px-5 py-3.5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
                {editingId ? `EDIT EVENT · ${editingId}` : 'REGISTER NEW EVENT'}
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className={cn(BRAND_SECONDARY_BTN_CLASS, 'p-1')}
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 p-5 sm:p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-[#141815]">
                  Event Name
                  <input
                    className={inputClass}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-[#141815]">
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
                <label className="text-xs font-semibold text-[#141815]">
                  City
                  <input
                    className={inputClass}
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-[#141815]">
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
                <label className="text-xs font-semibold text-[#141815]">
                  Actual Guests
                  <input
                    type="number"
                    min={0}
                    className={`${inputClass} font-mono`}
                    value={form.actualHeadcount}
                    onChange={(e) => setForm((f) => ({ ...f, actualHeadcount: e.target.value }))}
                  />
                </label>
                <label className="text-xs font-semibold text-[#141815]">
                  Temp (°C)
                  <input
                    type="number"
                    className={`${inputClass} font-mono`}
                    value={form.tempC}
                    onChange={(e) => setForm((f) => ({ ...f, tempC: e.target.value }))}
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-[#141815]">
                  Latitude
                  <input
                    type="number"
                    step="0.0001"
                    className={`${inputClass} font-mono`}
                    value={form.lat}
                    onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-[#141815]">
                  Longitude
                  <input
                    type="number"
                    step="0.0001"
                    className={`${inputClass} font-mono`}
                    value={form.lng}
                    onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
                    required
                  />
                </label>
              </div>

              <div className="border border-[#E2EBE5] bg-[#EDF5F0] p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#141815]">
                    PLANNED MENU ITEMS
                  </span>
                  <button
                    type="button"
                    onClick={addDishRow}
                    className={cn(
                      BRAND_SECONDARY_BTN_CLASS,
                      'px-2.5 py-1 font-mono text-[11px]',
                    )}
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
                        className="col-span-6 h-8 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2 text-xs text-[#141815] outline-none focus:border-[#14532D]"
                        required
                      />
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        aria-label="Prepared kg"
                        value={item.preparedKg}
                        onChange={(e) => updateDishRow(idx, { preparedKg: Number(e.target.value) })}
                        className="col-span-3 h-8 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2 text-right font-mono text-xs text-[#141815] outline-none focus:border-[#14532D]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => updateDishRow(idx, { isVeg: !item.isVeg })}
                        className="col-span-2 h-8 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] font-mono text-[10px] font-semibold uppercase text-[#141815]"
                      >
                        {item.isVeg ? 'VEG' : 'NON-VEG'}
                      </button>
                      <button
                        type="button"
                        disabled={form.plannedItems.length <= 1}
                        onClick={() => removeDishRow(idx)}
                        aria-label="Remove dish"
                        className="col-span-1 grid h-8 place-items-center rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] text-rose-800 disabled:opacity-30"
                      >
                        <X size={12} strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E2EBE5] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className={cn(BRAND_SECONDARY_BTN_CLASS, 'h-9 px-4 font-mono text-xs')}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={cn(
                    BRAND_PRIMARY_BTN_CLASS,
                    'h-9 px-5 font-mono text-xs uppercase disabled:opacity-50',
                  )}
                >
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Event'}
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
          <TableSkeleton rows={5} columns={6} />
        </div>
      }
    >
      <HostEventsCrudContent />
    </Suspense>
  );
}
