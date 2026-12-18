export type EventType = 'Winter Wedding' | 'House Party' | 'Community Dinner / Langar';

export interface Portion {
  dish: string;
  baseQty: string;
  adjustedQty: string;
  plates: number;
}

export interface SurplusDetails {
  summary: string;
  portions: number;
  pickupDeadline: string;
  address: string;
}

export interface DawatEvent {
  id: string;
  title: string;
  city: string;
  eventType: EventType;
  guests: number;
  temperature: number;
  status: 'available' | 'claimed' | 'scheduled';
  surplus?: SurplusDetails;
  ngoName?: string;
  createdAt: string;
}

export interface CreateEventPayload {
  city: string;
  guests: number;
  eventType: EventType;
  ageMix: { adults: number; kids: number; elders: number };
  demoMode: boolean;
}
