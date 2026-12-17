/**
 * Core TypeScript domain models for the DaawatDrop surplus food rescue workflow.
 */

export type SurplusBatchStatus = 'AVAILABLE' | 'ESCALATED' | 'CLAIMED' | 'EXPIRED';

export type NgoTier = 'PRIMARY' | 'BACKUP';

export interface Event {
  eventId: string;
  name: string;
  venue: string;
  city: string;
  eventDate: string; // ISO 8601 timestamp
  expectedHeadcount: number;
  actualHeadcount?: number;
  catererName?: string;
  catererPhone?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SurplusBatch {
  batchId: string;
  eventId: string;
  foodSummary: string;
  estimatedServings: number;
  dietaryNotes?: string;
  pickupWindowEnd: string; // ISO 8601 timestamp
  status: SurplusBatchStatus;
  escalationCount: number;
  claimedByNgoId?: string;
  claimedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NGO {
  ngoId: string;
  name: string;
  city: string;
  tier: NgoTier;
  contactPhone: string;
  contactEmail?: string;
  maxCapacityServings: number;
  isActive: boolean;
}

export interface ClaimRequest {
  ngoId: string;
  volunteerName?: string;
  volunteerPhone?: string;
  pickupEtaMinutes?: number;
}
