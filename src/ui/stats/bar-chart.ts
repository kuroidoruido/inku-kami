/** One group of the bar chart: a label under the pair of bars, and the two counts. */
export interface BarGroup {
  /** Unique key, used in the testIDs. */
  readonly key: string;
  /** Label under the bar pair (a year, or a month's French initial). */
  readonly label: string;
  /** Finished (READ) count — blue bar. */
  readonly read: number;
  /** Abandoned (ABANDONED) count — red bar. */
  readonly abandoned: number;
}

/**
 * The tallest bar's count across all groups — the chart's 100% reference. Falls back to 1 when
 * every count is 0, so the bar heights compute to 0 instead of NaN (no division by zero).
 */
export function maxBarCount(groups: readonly { read: number; abandoned: number }[]): number {
  let max = 0;
  for (const g of groups) max = Math.max(max, g.read, g.abandoned);
  return max === 0 ? 1 : max;
}

/** A bar's height as a percentage of the fixed-height chart area: count / max * 100. */
export function barHeightPct(count: number, max: number): number {
  return (count / max) * 100;
}
