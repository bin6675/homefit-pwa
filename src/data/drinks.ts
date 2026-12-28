import type { AlcoholLog, DailyLog, DrinkType } from '../types';

export interface DrinkPreset {
  id: DrinkType;
  label: string;
  unit: string;
  calories: number;
  detail: string;
}

export const DRINK_PRESETS: DrinkPreset[] = [
  { id: 'soju_glass', label: '소주', unit: '잔', calories: 64, detail: '50ml 기준' },
  { id: 'soju_bottle', label: '소주', unit: '병', calories: 408, detail: '360ml 기준' },
  { id: 'beer_can', label: '맥주', unit: '캔', calories: 150, detail: '355ml 기준' },
  { id: 'beer_draft', label: '생맥주', unit: '잔', calories: 210, detail: '500cc 기준' },
  { id: 'highball', label: '하이볼', unit: '잔', calories: 140, detail: '300ml 기준' },
  { id: 'whisky', label: '위스키', unit: '샷', calories: 70, detail: '30ml 기준' },
  { id: 'wine', label: '와인', unit: '잔', calories: 125, detail: '150ml 기준' },
  { id: 'makgeolli', label: '막걸리', unit: '잔', calories: 110, detail: '200ml 기준' },
];

export function calculateAlcoholCalories(alcohol?: AlcoholLog): number {
  if (!alcohol || !alcohol.drank) return 0;
  return DRINK_PRESETS.reduce((sum, preset) => {
    const count = alcohol.drinks[preset.id] ?? 0;
    return sum + count * preset.calories;
  }, 0);
}

export function calculateFoodCalories(log?: DailyLog): number {
  if (!log) return 0;
  return log.meals.reduce((sum, item) => sum + (Number.isFinite(item.calories) ? item.calories : 0), 0);
}

export function calculateTotalCalories(log?: DailyLog): {
  food: number;
  alcohol: number;
  total: number;
} {
  const food = calculateFoodCalories(log);
  const alcohol = calculateAlcoholCalories(log?.alcohol);
  return { food, alcohol, total: food + alcohol };
}

export function formatDrinkSummary(alcohol?: AlcoholLog): string {
  if (!alcohol || !alcohol.drank) return '금주';
  const parts = DRINK_PRESETS.filter((p) => (alcohol.drinks[p.id] ?? 0) > 0).map(
    (p) => `${p.label} ${alcohol.drinks[p.id]}${p.unit}`,
  );
  return parts.length > 0 ? parts.join(' · ') : '음주 기록됨';
}
