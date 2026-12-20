import type {
  ClaimRequest,
  ClaimSurplusResult,
  CreateEventPayload,
  CreateNgoPayload,
  Event,
  NGO,
  NgoTier,
  SuggestedSurplusResult,
  SurplusBatch,
  SurplusBatchStatus,
  TriggerSurplusPayload,
  UpdateEventPayload,
  UpdateNgoPayload,
} from './types';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

export function isLiveApiConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function requireApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new ApiError(
      0,
      'NEXT_PUBLIC_API_BASE_URL is not configured. Set it in web-app/.env or web-app/.env.local.',
    );
  }
  return API_BASE_URL;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
    cache: 'no-store',
  });

  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const message =
      typeof payload.error === 'string'
        ? payload.error
        : typeof payload.message === 'string'
          ? payload.message
          : `Request failed (HTTP ${response.status})`;
    throw new ApiError(response.status, message);
  }

  return payload as T;
}

// ---------------------------------------------------------------------------
// Events CRUD API
// ---------------------------------------------------------------------------
export async function getEvents(): Promise<Event[]> {
  const res = await fetchJson<{ events: Event[] }>('/events');
  return res.events ?? [];
}

export async function getEvent(
  eventId: string,
): Promise<{
  event: Event;
  suggestedSurplus: SuggestedSurplusResult;
  activeBatch?: SurplusBatch | null;
}> {
  return fetchJson<{
    event: Event;
    suggestedSurplus: SuggestedSurplusResult;
    activeBatch?: SurplusBatch | null;
  }>(`/events/${encodeURIComponent(eventId)}`);
}

export async function createEvent(
  payload: CreateEventPayload,
): Promise<{ event: Event; suggestedSurplus: SuggestedSurplusResult }> {
  return fetchJson<{ event: Event; suggestedSurplus: SuggestedSurplusResult }>('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateEvent(
  eventId: string,
  payload: UpdateEventPayload,
): Promise<{ event: Event; suggestedSurplus: SuggestedSurplusResult }> {
  return fetchJson<{ event: Event; suggestedSurplus: SuggestedSurplusResult }>(
    `/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteEvent(eventId: string): Promise<{ deleted: boolean; eventId: string }> {
  return fetchJson<{ deleted: boolean; eventId: string }>(
    `/events/${encodeURIComponent(eventId)}`,
    { method: 'DELETE' },
  );
}

export async function updateHeadcount(
  eventId: string,
  actualHeadcount: number,
  tempC?: number,
): Promise<{ event: Event; suggestedSurplus: SuggestedSurplusResult }> {
  return fetchJson<{ event: Event; suggestedSurplus: SuggestedSurplusResult }>(
    `/events/${encodeURIComponent(eventId)}/headcount`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        actualHeadcount,
        ...(tempC !== undefined ? { tempC } : {}),
      }),
    },
  );
}

// ---------------------------------------------------------------------------
// NGOs CRUD API
// ---------------------------------------------------------------------------
export async function getNgos(city = 'Jabalpur', tier?: NgoTier): Promise<NGO[]> {
  const params = new URLSearchParams({ city });
  if (tier) params.set('tier', tier);
  const res = await fetchJson<{ ngos: NGO[] }>(`/ngos?${params.toString()}`);
  return res.ngos ?? [];
}

export async function getNgo(ngoId: string): Promise<NGO> {
  const res = await fetchJson<{ ngo: NGO }>(`/ngos/${encodeURIComponent(ngoId)}`);
  return res.ngo;
}

export async function createNgo(payload: CreateNgoPayload): Promise<NGO> {
  const res = await fetchJson<{ ngo: NGO }>('/ngos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.ngo;
}

export async function updateNgo(ngoId: string, payload: UpdateNgoPayload): Promise<NGO> {
  const res = await fetchJson<{ ngo: NGO }>(`/ngos/${encodeURIComponent(ngoId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.ngo;
}

export async function deleteNgo(ngoId: string): Promise<{ deleted: boolean; ngoId: string }> {
  return fetchJson<{ deleted: boolean; ngoId: string }>(`/ngos/${encodeURIComponent(ngoId)}`, {
    method: 'DELETE',
  });
}

// ---------------------------------------------------------------------------
// Surplus Rescue API
// ---------------------------------------------------------------------------
export async function getSurplusBatches(
  city = 'Jabalpur',
  status: SurplusBatchStatus = 'AVAILABLE',
): Promise<SurplusBatch[]> {
  const params = new URLSearchParams({ city, status });
  const res = await fetchJson<{ batches: SurplusBatch[] }>(`/surplus?${params.toString()}`);
  return res.batches ?? [];
}

export async function getBatch(batchId: string): Promise<SurplusBatch> {
  const res = await fetchJson<{ batch: SurplusBatch }>(`/surplus/${encodeURIComponent(batchId)}`);
  return res.batch;
}

export async function triggerSurplus(payload: TriggerSurplusPayload): Promise<SurplusBatch> {
  const res = await fetchJson<{ batch: SurplusBatch }>('/surplus', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.batch;
}

export async function deliverBatch(batchId: string): Promise<SurplusBatch> {
  const res = await fetchJson<{ batch: SurplusBatch }>(
    `/surplus/${encodeURIComponent(batchId)}/deliver`,
    {
      method: 'POST',
    },
  );
  return res.batch;
}

export async function cancelAndEscalateBatch(
  batchId: string,
  reason?: string,
): Promise<{
  batch: SurplusBatch;
  notifiedCount: number;
  notifiedNgoIds: string[];
  excludedNgoIds: string[];
}> {
  return fetchJson<{
    batch: SurplusBatch;
    notifiedCount: number;
    notifiedNgoIds: string[];
    excludedNgoIds: string[];
  }>(`/surplus/${encodeURIComponent(batchId)}/cancel-and-escalate`, {
    method: 'POST',
    body: JSON.stringify(reason?.trim() ? { reason: reason.trim() } : {}),
  });
}

/**
 * Claims a surplus batch atomically. Never throws on HTTP 409 Conflict;
 * returns { status, data } so UI components can render 200 OK vs 409 Conflict banners.
 */
export async function claimSurplus(
  batchId: string,
  payload: ClaimRequest,
): Promise<ClaimSurplusResult> {
  const baseUrl = requireApiBaseUrl();
  const response = await fetch(`${baseUrl}/surplus/${encodeURIComponent(batchId)}/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  const data = (await response.json().catch(() => ({}))) as {
    batch?: SurplusBatch;
    error?: string;
    message?: string;
  };
  return { status: response.status, data };
}
