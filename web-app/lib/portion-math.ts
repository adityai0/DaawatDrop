import type { PlannedFoodItem, SuggestedSurplusResult, SurplusItem } from './types';

export const KG_PER_SERVING = 0.35;
export const COLD_WEATHER_THRESHOLD_C = 12;
export const COLD_WEATHER_CONSUMPTION_FACTOR = 1.1;

export function getColdWeatherFactor(tempC?: number): number {
  return tempC !== undefined && tempC < COLD_WEATHER_THRESHOLD_C
    ? COLD_WEATHER_CONSUMPTION_FACTOR
    : 1.0;
}

export function computeTotalsFromItems(items: SurplusItem[]): {
  totalKg: number;
  estimatedServings: number;
} {
  const totalKg = Number(
    items.reduce((sum, item) => sum + Math.max(0, item.surplusKg), 0).toFixed(1),
  );
  const estimatedServings = Math.floor(totalKg / KG_PER_SERVING);
  return { totalKg, estimatedServings };
}

/**
 * Deterministic winter wedding food surplus estimator mirroring the AWS backend portionMath.ts.
 */
export function calculateSuggestedSurplus(
  expectedHeadcount: number,
  actualHeadcount: number | undefined,
  plannedItems: PlannedFoodItem[],
  tempC?: number,
): SuggestedSurplusResult {
  const safeItems = Array.isArray(plannedItems) ? plannedItems : [];
  const tempFactor = getColdWeatherFactor(tempC);
  const effectiveHeadcount = Math.max(0, actualHeadcount ?? expectedHeadcount);
  const consumedRatio =
    expectedHeadcount > 0 ? Math.min(1, (effectiveHeadcount * tempFactor) / expectedHeadcount) : 1;

  const items: SurplusItem[] = safeItems.map((item) => ({
    name: item.name,
    surplusKg: Math.max(0, Number(((item.preparedKg ?? 0) * (1 - consumedRatio)).toFixed(1))),
    isVeg: Boolean(item.isVeg),
  }));

  const { totalKg, estimatedServings } = computeTotalsFromItems(items);

  return {
    items,
    totalKg,
    estimatedServings,
  };
}
