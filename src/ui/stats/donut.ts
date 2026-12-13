import type { TypeCount } from '../../domain/workflows/load-stats.ts';

/** One slice of the donut: a type, its sweep, and where it starts on the ring. */
export interface DonutSlice {
  readonly type: string;
  readonly count: number;
  readonly color: string;
  /** Cumulative start angle in degrees, 0 at 12 o'clock, clockwise. */
  readonly startAngle: number;
  /** Sweep angle in degrees (pure: the slices' sweeps sum to 360°). */
  readonly angle: number;
}

/**
 * One `<circle>` of the SVG donut: the slice's arc as a dash of the circle's circumference.
 * `dasharray` = "dash gap" (the dash is the visible arc, the gap shows the underlay circle =
 * the 2 px separator in the text color); `dashoffset` shifts the dash to the slice's start.
 */
export interface DonutDash {
  readonly type: string;
  readonly color: string;
  readonly dasharray: string;
  readonly dashoffset: number;
}

/**
 * The donut's slices from the per-type counts: one slice per type, sweep proportional to its
 * share of `total`, starting at the previous slice's end (0° = top, clockwise). The sweeps
 * sum to exactly 360°. Pure — the component maps them to `<circle stroke-dasharray>`.
 */
export function donutSlices(types: readonly TypeCount[], total: number): DonutSlice[] {
  let cursor = 0;
  return types.map((t) => {
    const sweep = total > 0 ? (t.count / total) * 360 : 0;
    const slice: DonutSlice = { type: t.type, count: t.count, color: t.color, startAngle: cursor, angle: sweep };
    cursor += sweep;
    return slice;
  });
}

/**
 * Maps the slices to SVG circle dashes on a circle of the given `radius` (viewBox units),
 * leaving a `gapUnits`-wide gap at each slice's end so the underlay circle shows through as
 * the separator. A circle's dash pattern starts at 3 o'clock; the extra 3/4 of the circumference
 * in the offset puts 0° at the top — no `transform` needed (a string transform's rotation
 * center is dropped by the engine, which would rotate the ring out of the viewBox).
 */
export function donutDashes(slices: readonly DonutSlice[], radius: number, gapUnits: number): DonutDash[] {
  const c = 2 * Math.PI * radius;
  return slices.map((s) => {
    const len = Math.max(0, (s.angle / 360) * c - gapUnits);
    return { type: s.type, color: s.color, dasharray: `${len} ${c - len}`, dashoffset: (-s.startAngle / 360) * c - 0.75 * c };
  });
}
