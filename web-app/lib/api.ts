import type { CreateEventPayload, DawatEvent, SurplusDetails } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

let mockEvents: DawatEvent[] = [
  {
    id: 'evt-101',
    title: 'Sharma Winter Wedding',
    city: 'Jabalpur',
    eventType: 'Winter Wedding',
    guests: 260,
    temperature: 10,
    status: 'available',
    surplus: {
      summary: 'Dal makhani, paneer tikka & jeera rice',
      portions: 45,
      pickupDeadline: 'Today, 10:30 PM',
      address: 'The Grand Heritage, Civil Lines, Jabalpur',
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: 'evt-102',
    title: 'Verma Family House Party',
    city: 'Bhopal',
    eventType: 'House Party',
    guests: 85,
    temperature: 12,
    status: 'available',
    surplus: {
      summary: 'Chole, pulao & hot chai',
      portions: 28,
      pickupDeadline: 'Today, 9:45 PM',
      address: '22 Arera Colony, Bhopal',
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: 'evt-103',
    title: 'Community Winter Langar',
    city: 'Indore',
    eventType: 'Community Dinner / Langar',
    guests: 320,
    temperature: 9,
    status: 'claimed',
    surplus: {
      summary: 'Seasonal dal, roti & gajar halwa',
      portions: 62,
      pickupDeadline: 'Today, 10:00 PM',
      address: 'Annapurna Road, Indore',
    },
    ngoName: 'Seva Sadan Foundation',
    createdAt: new Date().toISOString(),
  },
];

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!API_URL) return null;
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function getEvents(): Promise<DawatEvent[]> {
  return (await request<DawatEvent[]>('/events')) ?? [...mockEvents];
}

export async function createEvent(payload: CreateEventPayload): Promise<DawatEvent> {
  const remote = await request<DawatEvent>('/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (remote) return remote;
  const event: DawatEvent = {
    id: `evt-${Date.now()}`,
    title: payload.eventType === 'Winter Wedding' ? 'Winter Wedding' : payload.eventType,
    city: payload.city,
    eventType: payload.eventType,
    guests: payload.guests,
    temperature: 10,
    status: 'scheduled',
    createdAt: new Date().toISOString(),
  };
  mockEvents = [event, ...mockEvents];
  return event;
}

export async function triggerSurplus(
  eventId: string,
  payload: SurplusDetails,
): Promise<{ ok: boolean; message: string }> {
  const remote = await request<{ ok: boolean; message: string }>(`/events/${eventId}/surplus`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (remote) return remote;
  mockEvents = mockEvents.map((event) =>
    event.id === eventId ? { ...event, surplus: payload, status: 'available' } : event,
  );
  return { ok: true, message: 'SNS Alert dispatched to registered NGOs' };
}

export async function claimPickup(
  eventId: string,
  ngoName: string,
): Promise<{ ok: boolean; event?: DawatEvent }> {
  const remote = await request<{ ok: boolean; event?: DawatEvent }>(`/rescue/${eventId}/claim`, {
    method: 'POST',
    body: JSON.stringify({ ngoName }),
  });
  if (remote) return remote;
  let claimed: DawatEvent | undefined;
  mockEvents = mockEvents.map((event) => {
    if (event.id !== eventId) return event;
    claimed = { ...event, status: 'claimed', ngoName };
    return claimed;
  });
  return { ok: Boolean(claimed), event: claimed };
}
