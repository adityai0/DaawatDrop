'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { Building2, MapPin, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { NgoTierBadge } from '@/components/status-badge';
import { BRAND_PRIMARY_BTN_CLASS, BRAND_SECONDARY_BTN_CLASS } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorBanner } from '@/components/ui/error-banner';
import { TableSkeleton } from '@/components/ui/skeletons';
import { createNgo, deleteNgo, getNgos, updateNgo } from '@/lib/api';
import type { NGO, NgoTier } from '@/lib/types';
import { cn } from '@/lib/utils';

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
        setNotice(`200 OK · Updated NGO "${updated.name}"`);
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
        setNotice(`201 CREATED · Registered NGO "${created.name}"`);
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
      setNotice(`200 OK · Removed NGO ${ngoId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete NGO.');
    } finally {
      setDeleting(false);
    }
  };

  const inputClass =
    'mt-1 h-9 w-full rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 text-sm text-[#141815] outline-none focus:border-[#14532D]';

  return (
    <div className="w-full">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2EBE5] bg-[#EDF5F0] px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-10">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14532D]">
            02 / NGOS DIRECTORY
          </span>
          <h1 className="mt-1.5 text-[clamp(1.65rem,3vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-[#141815]">
            Partner NGOs (Primary &amp; Backup)
          </h1>
          <p className="mt-1 text-[clamp(0.9rem,1.05vw,1.05rem)] leading-relaxed text-[#526057]">
            Register, filter by escalation tier, update SES emails, or remove partner organizations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] px-2.5 py-1.5">
            <MapPin size={13} strokeWidth={1.75} className="text-[#14532D]" />
            <input
              aria-label="Filter city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-24 bg-transparent font-mono text-xs text-[#141815] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadNgos(city, tierFilter)}
            className={cn(
              BRAND_SECONDARY_BTN_CLASS,
              'inline-flex h-9 items-center gap-1.5 px-3 font-mono text-xs',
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
            <Plus size={14} strokeWidth={1.75} /> + Register NGO
          </button>
        </div>
      </div>

      <div className="w-full px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mb-5 inline-flex divide-x divide-[#E2EBE5] border border-[#E2EBE5] bg-[#FFFFFF]">
          {(['ALL', 'PRIMARY', 'BACKUP'] as TierFilter[]).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={cn(
                'px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider transition-colors',
                tierFilter === tier
                  ? 'bg-[#14532D] text-[#F9FCFA]'
                  : 'bg-[#FFFFFF] text-[#526057] hover:bg-[#EDF5F0] hover:text-[#141815]',
              )}
            >
              {tier}
            </button>
          ))}
        </div>

        {error && (
          <ErrorBanner
            message={error}
            onRetry={() => void loadNgos(city, tierFilter)}
            className="mb-5"
          />
        )}
        {notice && (
          <div className="mb-5 rounded-sm border border-[#14532D]/25 bg-[#EAF4EC] px-4 py-3 font-mono text-xs text-[#14532D]">
            {notice}
          </div>
        )}

        {loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : ngos.length === 0 ? (
          <EmptyState
            icon={Building2}
            kicker={`GSI1 · NGO#${city.toUpperCase()}`}
            title={`No ${tierFilter === 'ALL' ? '' : `${tierFilter} `}NGOs in ${city}`}
            description="Register a primary or backup NGO partner so Step Functions can route SES surplus alerts."
            action={
              <button
                type="button"
                onClick={openCreateModal}
                className={cn(
                  BRAND_PRIMARY_BTN_CLASS,
                  'inline-flex h-9 items-center gap-1.5 px-4 font-mono text-xs',
                )}
              >
                <Plus size={14} strokeWidth={1.75} /> + Register NGO
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto border border-[#E2EBE5] bg-[#FFFFFF]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2EBE5] bg-[#EDF5F0] font-mono text-[11px] uppercase tracking-wider text-[#526057]">
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">City / Coords</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2EBE5]">
                {ngos.map((ngo) => (
                  <tr key={ngo.ngoId} className="hover:bg-[#F9FCFA]">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#141815]">{ngo.name}</p>
                      <p className="font-mono text-[11px] text-[#526057]">{ngo.ngoId}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <NgoTierBadge tier={ngo.tier} />
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[#141815]">{ngo.city}</p>
                      <p className="font-mono text-[11px] text-[#526057]">
                        {ngo.location.lat.toFixed(4)}, {ngo.location.lng.toFixed(4)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      <p className="text-[#141815]">{ngo.contactPhone}</p>
                      {ngo.contactEmail && <p className="text-[#526057]">{ngo.contactEmail}</p>}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px]">
                      <span
                        className={cn(
                          'rounded-sm border px-2 py-0.5 uppercase',
                          ngo.isActive
                            ? 'border-[#14532D]/25 bg-[#EAF4EC] text-[#14532D]'
                            : 'border-[#E2EBE5] bg-[#EDF5F0] text-[#526057]',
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
                          className={cn(
                            BRAND_SECONDARY_BTN_CLASS,
                            'inline-flex h-8 items-center gap-1 px-2.5 font-mono text-[11px]',
                          )}
                        >
                          <Pencil size={12} strokeWidth={1.75} /> Edit
                        </button>
                        {confirmDeleteId === ngo.ngoId ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deleting}
                              onClick={() => void handleDelete(ngo.ngoId)}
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
                            onClick={() => setConfirmDeleteId(ngo.ngoId)}
                            aria-label={`Delete ${ngo.name}`}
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
          aria-label={editingId ? 'Edit NGO' : 'Register NGO'}
        >
          <div className="w-full max-w-lg rounded-sm border border-[#E2EBE5] bg-[#FFFFFF] shadow-md">
            <div className="flex items-center justify-between border-b border-[#E2EBE5] bg-[#EDF5F0] px-5 py-3.5">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#141815]">
                {editingId ? `EDIT NGO · ${editingId}` : 'REGISTER PARTNER NGO'}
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
              <label className="block text-xs font-semibold text-[#141815]">
                Organization Name
                <input
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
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
                <label className="text-xs font-semibold text-[#141815]">
                  Contact Phone
                  <input
                    className={`${inputClass} font-mono`}
                    value={form.contactPhone}
                    onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-[#141815]">
                  Email (SES Verified)
                  <input
                    type="email"
                    className={`${inputClass} font-mono`}
                    value={form.contactEmail}
                    onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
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

              <label className="flex items-center gap-2 text-xs font-semibold text-[#141815]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="size-4 accent-[#14532D]"
                />
                Active for SES &amp; SNS surplus alerts
              </label>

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
                  {saving ? 'Saving…' : editingId ? 'Save NGO' : 'Register NGO'}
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
          <TableSkeleton rows={5} columns={6} />
        </div>
      }
    >
      <HostNgosCrudContent />
    </Suspense>
  );
}
