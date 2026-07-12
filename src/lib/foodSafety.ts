import type { TemperatureArea } from './types';

/** Simple HACCP-style thresholds. Values outside these ranges are flagged critical. */
const THRESHOLDS: Record<TemperatureArea, { min?: number; max?: number }> = {
	freezer: { max: -15 },
	fridge: { max: 5 },
	cooked_food: { min: 63 },
	oil: { max: 190 }
};

export function isCriticalTemperature(area: TemperatureArea, valueC: number): boolean {
	const range = THRESHOLDS[area];
	if (range.min !== undefined && valueC < range.min) return true;
	if (range.max !== undefined && valueC > range.max) return true;
	return false;
}
