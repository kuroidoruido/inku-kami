import type { YearCount } from '../../domain/workflows/load-stats.ts';

/**
 * The tallest bar's count across all years — the chart's 100% reference. Falls back to 1 when
 * every count is 0, so the bar heights compute to 0 instead of NaN (no division by zero).
 */
export function maxBarCount(perYear: readonly YearCount[]): number {
  let max = 0;
  for (const y of perYear) max = Math.max(max, y.read, y.abandoned);
  return max === 0 ? 1 : max;
}

/** A bar's height as a percentage of the fixed-height chart area: count / max * 100. */
export function barHeightPct(count: number, max: number): number {
  return (count / max) * 100;
}
