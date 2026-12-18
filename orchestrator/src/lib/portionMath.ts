/**
 * Deterministic winter wedding food surplus estimator for DaawatDrop.
 */

import type { PlannedFoodItem, SurplusItem } from '../types/models.js';

export interface SuggestedSurplusResult {
  items: SurplusItem[];
  totalKg: number;
  estimatedServings: number;
}

const KG_PER_SERVING = 0.35;
const COLD_WEATHER_THRESHOLD_C = 12;
const COLD_WEATHER_CONSUMPTION_FACTOR = 1.1;

/**
 * Estimates leftover food items, total weight, and rescue meal servings.
 * Cold evenings (< 12 C) increase expected per-guest consumption by 10%.
 */
export function calculateSuggestedSurplus(
  expectedHeadcount: number,
  actualHeadcount: number | undefined,
  plannedItems: PlannedFoodItem[],
  tempC?: number,
): SuggestedSurplusResult {
  const tempFactor =
    tempC !== undefined && tempC < COLD_WEATHER_THRESHOLD_C ? COLD_WEATHER_CONSUMPTION_FACTOR : 1.0;

  const effectiveHeadcount = Math.max(0, actualHeadcount ?? expectedHeadcount);
  const consumedRatio =
    expectedHeadcount > 0 ? Math.min(1, (effectiveHeadcount * tempFactor) / expectedHeadcount) : 1;

  const items: SurplusItem[] = plannedItems.map((item) => ({
    name: item.name,
    surplusKg: Math.max(0, Number((item.preparedKg * (1 - consumedRatio)).toFixed(1))),
    isVeg: item.isVeg,
  }));

  const totalKg = Number(items.reduce((sum, item) => sum + item.surplusKg, 0).toFixed(1));
  const estimatedServings = Math.floor(totalKg / KG_PER_SERVING);

  return {
    items,
    totalKg,
    estimatedServings,
  };
}
