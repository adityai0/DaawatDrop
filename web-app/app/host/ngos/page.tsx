'use client';

import dynamic from 'next/dynamic';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Building2, MapPin, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import {
  FlatEmptyState,
  FlatErrorBanner,
  FlatMapSkeleton,
  FlatTableSkeleton,
} from '@/components/flat-states';
import { NgoTierBadge } from '@/components/status-badge';
import { createNgo, deleteNgo, getNgos, updateNgo } from '@/lib/api';
import { PRIMARY_BTN_CLASS, SECONDARY_BTN_CLASS } from '@/lib/styles';
import type { GeoPoint, NGO, NgoTier } from '@/lib/types';
import { cn } from '@/lib/utils';

const LocationPickerMap = dynamic(() => import('@/components/LocationPickerMap'), {
  ssr: false,
  loading: () => <FlatMapSkeleton className="h-[260px] w-full rounded-sm border-[#E5E5E5]" />,
});

type TierFilter = 'ALL' | NgoTier;

interface NgoFormState {
  name: string;
  city: string;
  tier: NgoTier;
  contactPhone: string;
  contactEmail: string;
  lat: string;
  lng: string;
  isActive: boolean;
}

function toNgoFormState(ngo?: NGO): NgoFormState {
  if (!ngo) {
    return {
      name: '',
      city: 'Jabalpur',
      tier: 'PRIMARY',
      contactPhone: '+91-98260-',
      contactEmail: '',
      lat: '23.1686',
      lng: '79.9339',
      isActive: true,
    };
  }
  return {
    name: ngo.name,
    city: ngo.city,
    tier: ngo.tier,
    contactPhone: ngo.contactPhone,
    contactEmail: ngo.contactEmail ?? '',
    lat: String(ngo.location.lat),
    lng: String(ngo.location.lng),
    isActive: ngo.isActive,
  };
}

function HostNgosCrudContent() {
  const [city, setCity] = useState('Jabalpur');
  const [tierFilter, setTierFilter] = useState<TierFilter>('ALL');
  const [ngos, setNgos] = useState<NGO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<NgoFormState>(() => toNgoFormState());
  const [saving, setSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadNgos = useCallback(async (selectedCity: string, selectedTier: TierFilter) => {
    setLoading(true);
    setError('');
    try {
      const list = await getNgos(selectedCity, selectedTier === 'ALL' ? undefined : selectedTier);
      setNgos(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load NGOs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getNgos(city, tierFilter === 'ALL' ? undefined : tierFilter)
      .then((list) => {
        if (cancelled) return;
        setNgos(list);
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load NGOs.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city, tierFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(toNgoFormState());
    setModalOpen(true);
    setError('');
  };

  const openEditModal = (ngo: NGO) => {
    setEditingId(ngo.ngoId);
    setForm(toNgoFormState(ngo));
    setModalOpen(true);
    setError('');
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      if (editingId) {
        const updated = await updateNgo(editingId, {
          name: form.name.trim(),
          city: form.city.trim(),
          tier: form.tier,
          contactPhone: form.contactPhone.trim(),
          contactEmail: form.contactEmail.trim() || null,
          location: { lat: Number(form.lat), lng: Number(form.lng) },
          isActive: form.isActive,
        });
        setNgos((prev) => prev.map((item) => (item.ngoId === editingId ? updated : item)));
        setNotice(`Updated NGO "${updated.name}"`);
      } else {
        const created = await createNgo({
          name: form.name.trim(),
          city: form.city.trim(),
          tier: form.tier,
          contactPhone: form.contactPhone.trim(),
          ...(form.contactEmail.trim() ? { contactEmail: form.contactEmail.trim() } : {}),
          location: { lat: Number(form.lat), lng: Number(form.lng) },
          isActive: form.isActive,
        });
        setNgos((prev) => [created, ...prev]);
        setNotice(`Registered NGO "${created.name}"`);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save NGO.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ngoId: string) => {
    setDeleting(true);
    setError('');
    setNotice('');
    try {
      await deleteNgo(ngoId);
      setNgos((prev) => prev.filter((item) => item.ngoId !== ngoId));
      setConfirmDeleteId(null);
      setNotice('NGO removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete NGO.');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'mt-1 h-9 w-full rounded-sm border border-[#D4D4D8] bg-white px-2.5 text-sm text-[#0A0A0A] outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20';

  return (
    <div className="w-full bg-white text-[#0A0A0A]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#EAEAEA] bg-[#FAFAFA] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#525252]">
            02 / NGOS DIRECTORY
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.1] tracking-[0.005em] text-[#0A0A0A]">
            Partner NGOs
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#525252]">
            Register primary and backup organizations, update emails, or pause alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-9 items-center gap-1.5 rounded-sm border border-[#D4D4D8] bg-white px-2.5">
            <MapPin size={13} strokeWidth={1.6} className="shrink-0 text-[#16A34A]" />
            <input
              aria-label="Filter city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-24 bg-transparent font-mono text-xs text-[#0A0A0A] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadNgos(city, tierFilter)}
            className={cn(
              SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-3 font-mono text-xs',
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
            <Plus size={14} strokeWidth={1.75} /> Register NGO
          </button>
        </div>
      </div>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mb-5 inline-flex divide-x divide-[#D4D4D8] overflow-hidden rounded-sm border border-[#D4D4D8] bg-white">
          {(['ALL', 'PRIMARY', 'BACKUP'] as TierFilter[]).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={cn(
                'cursor-pointer px-4 py-2.5 font-mono text-xs uppercase leading-none tracking-[0.12em] whitespace-nowrap transition-colors',
                tierFilter === tier
                  ? 'bg-[#2563EB] font-bold text-white'
                  : 'bg-white font-semibold text-[#525252] hover:bg-[#FAFAFA] hover:text-[#0A0A0A]',
              )}
            >
              {tier}
            </button>
          ))}
        </div>

        {error && (
          <FlatErrorBanner
            message={error}
            onRetry={() => void loadNgos(city, tierFilter)}
            className="mb-5"
          />
        )}
        {notice && (
          <div className="mb-5 rounded-sm border border-[#16A34A]/35 bg-[#F0FDF4] px-4 py-3.5 font-mono text-xs text-[#14532D]">
            {notice}
          </div>
        )}

        {loading ? (
          <FlatTableSkeleton rows={5} columns={6} />
        ) : ngos.length === 0 ? (
          <FlatEmptyState
            icon={Building2}
            kicker={`${city.toUpperCase()} / ${tierFilter}`}
            title={`No ${tierFilter === 'ALL' ? '' : `${tierFilter} `}NGOs in ${city}`}
            description="Register a primary or backup NGO partner so alerts can reach nearby volunteers."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className={cn(
                  PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs',
                )}
              >
                <Plus size={14} strokeWidth={1.75} /> Register NGO
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-sm border border-[#E0E0E0] bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAEAEA] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-[0.14em] text-[#525252]">
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {ngos.map((ngo) => (
                  <tr key={ngo.ngoId} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0A0A0A]">{ngo.name}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <NgoTierBadge tier={ngo.tier} />
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[#0A0A0A]">{ngo.city}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      <p className="text-[#0A0A0A]">{ngo.contactPhone}</p>
                      {ngo.contactEmail && <p className="text-[#666666]">{ngo.contactEmail}</p>}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px]">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-sm border px-2.5 py-1.5 font-mono text-[10px] font-medium leading-none tracking-[0.12em] uppercase whitespace-nowrap',
                          ngo.isActive
                            ? 'border-[#16A34A]/35 bg-white text-[#16A34A]'
                            : 'border-[#D4D4D8] bg-[#FAFAFA] text-[#666666]',
                        )}
                      >
                        {ngo.isActive ? 'ACTIVE' : 'PAUSED'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(ngo)}
                          aria-label={`Edit ${ngo.name}`}
                          className={cn(
                            SECONDARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          <Pencil size={12} strokeWidth={1.6} /> Edit
                        </button>
                        {confirmDeleteId === ngo.ngoId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDelete(ngo.ngoId)}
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
                            onClick={() => setConfirmDeleteId(ngo.ngoId)}
                            aria-label={`Delete ${ngo.name}`}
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
          aria-label={editingId ? 'Edit NGO' : 'Register NGO'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-sm border border-[#D4D4D8] bg-white">
            <div className="flex items-center justify-between border-b border-[#EAEAEA] bg-[#FAFAFA] px-5 py-3.5">
              <span className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-[#0A0A0A]">
                {editingId ? 'EDIT NGO' : 'REGISTER PARTNER NGO'}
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
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Organization Name
                <input
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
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
                  Dispatch Tier
                  <select
                    className={`${inputClass} font-mono`}
                    value={form.tier}
                    onChange={(e) => setForm((f) => ({ ...f, tier: e.target.value as NgoTier }))}
                  >
                    <option value="PRIMARY">PRIMARY</option>
                    <option value="BACKUP">BACKUP</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Contact Phone
                  <input
                    className={`${inputClass} font-mono`}
                    value={form.contactPhone}
                    onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-medium text-[#0A0A0A]">
                  Email (verified)
                  <input
                    type="email"
                    className={`${inputClass} font-mono`}
                    value={form.contactEmail}
                    onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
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
                pinLabel="NGO"
                pinColor="#2563EB"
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

              <label className="flex items-center gap-2 text-xs font-medium text-[#0A0A0A]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="size-4 accent-[#2563EB]"
                />
                Active for surplus alerts
              </label>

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
                  {saving ? 'Saving...' : editingId ? 'Save NGO' : 'Register NGO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HostNgosCrudPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full px-4 py-6 sm:px-6 lg:px-10">
          <FlatTableSkeleton rows={5} columns={6} />
        </div>
      }
    >
      <HostNgosCrudContent />
    </Suspense>
  );
}
