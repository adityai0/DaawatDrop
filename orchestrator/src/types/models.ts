/**
 * Core TypeScript domain models for the DaawatDrop surplus food rescue workflow.
 */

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

/** Food item planned/prepared for the event */
export interface PlannedFoodItem {
  name: string; // e.g., "Dal Makhani", "Jeera Rice", "Gulab Jamun"
  preparedKg: number; // Total quantity cooked
  isVeg: boolean;
}

/** Food item left over and packaged for NGO rescue */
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
  tempC?: number; // Outdoor temperature for winter portion factor
  plannedItems: PlannedFoodItem[]; // Source of truth for surplus calculation
  activeBatchId?: string; // Pointer to the active/latest surplus batch for duplicate prevention
  status?: EventStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SurplusBatch {
  batchId: string;
  eventId: string;
  venue: string; // Denormalized for NGO claim UI
  city: string;
  location: GeoPoint; // Directly plotted on the NGO map view
  items: SurplusItem[]; // Structured breakdown of leftover dishes
  totalKg: number; // Sum of surplusKg
  estimatedServings: number; // Derived from totalKg (e.g., totalKg / 0.35 kg per meal)
  pickupWindowEnd: string; // ISO 8601 timestamp
  expiresAt: number; // Unix epoch (seconds) for conditional check & TTL
  status: SurplusBatchStatus;
  escalationCount: number;
  claimedByNgoId?: string;
  claimedByNgoName?: string;
  claimedAt?: string;
  deliveredAt?: string;
  excludedNgoIds?: string[]; // NGOs released after cancellation and blocked from reclaiming
  cancellationHistory?: CancellationHistoryEntry[];
  executionArn?: string; // AWS Step Functions ARN
  notifiedNgoIds?: string[]; // Primary NGOs emailed via SES on batch trigger
  escalatedNgoIds?: string[]; // Backup NGOs emailed via SES on escalation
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
