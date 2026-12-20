export type SurplusBatchStatus = 'AVAILABLE' | 'ESCALATED' | 'CLAIMED' | 'DELIVERED' | 'EXPIRED';

export type EventStatus = 'ACTIVE' | 'SURPLUS_ACTIVE' | 'DELIVERED';

export type NgoTier = 'PRIMARY' | 'BACKUP';

export interface CancellationHistoryEntry {
  ngoId: string;
  ngoName?: string;
  cancelledAt: string;
  reason?: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface PlannedFoodItem {
  name: string;
  preparedKg: number;
  isVeg: boolean;
}

export interface SurplusItem {
  name: string;
  surplusKg: number;
  isVeg: boolean;
}

export interface Event {
  eventId: string;
  name: string;
  venue: string;
  city: string;
  location: GeoPoint;
  expectedHeadcount: number;
  actualHeadcount?: number;
  tempC?: number;
  plannedItems: PlannedFoodItem[];
  activeBatchId?: string;
  status?: EventStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SurplusBatch {
  batchId: string;
  eventId: string;
  venue: string;
  city: string;
  location: GeoPoint;
  items: SurplusItem[];
  totalKg: number;
  estimatedServings: number;
  pickupWindowEnd: string;
  expiresAt: number;
  status: SurplusBatchStatus;
  escalationCount: number;
  claimedByNgoId?: string;
  claimedByNgoName?: string;
  claimedAt?: string;
  deliveredAt?: string;
  excludedNgoIds?: string[];
  cancellationHistory?: CancellationHistoryEntry[];
  notifiedNgoIds?: string[];
  escalatedNgoIds?: string[];
  executionArn?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NGO {
  ngoId: string;
  name: string;
  city: string;
  tier: NgoTier;
  location: GeoPoint;
  contactPhone: string;
  contactEmail?: string;
  isActive: boolean;
}

export interface ClaimRequest {
  ngoId: string;
  ngoName?: string;
  pickupEtaMinutes?: number;
  sig?: string;
}

export interface SuggestedSurplusResult {
  items: SurplusItem[];
  totalKg: number;
  estimatedServings: number;
}

export interface CreateEventPayload {
  name: string;
  venue: string;
  city: string;
  location: GeoPoint;
  expectedHeadcount: number;
  actualHeadcount?: number;
  tempC?: number;
  plannedItems: PlannedFoodItem[];
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export interface CreateNgoPayload {
  name: string;
  city: string;
  tier: NgoTier;
  location: GeoPoint;
  contactPhone: string;
  contactEmail?: string;
  isActive?: boolean;
}

export type UpdateNgoPayload = Partial<Omit<CreateNgoPayload, 'contactEmail'>> & {
  contactEmail?: string | null;
};

export interface TriggerSurplusPayload {
  eventId: string;
  items?: SurplusItem[];
  pickupWindowEnd?: string;
  waitSeconds?: number;
}

export interface ClaimSurplusResult {
  status: number;
  data: {
    batch?: SurplusBatch;
    error?: string;
    message?: string;
  };
}
