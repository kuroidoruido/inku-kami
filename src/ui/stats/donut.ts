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

/** The overlap (degrees) added to each rendered segment but the last, so joints show no seam. */
const OVERLAP_DEG = 1;

/** A single border-segment can cover at most ~90° of the ring (one side of a rounded view). */
const MAX_SEGMENT_DEG = 90;

/** One renderable border-segment of the donut: an arc of at most 90°, rotated to its start angle. */
export interface DonutSegment {
  readonly type: string;
  readonly color: string;
  readonly startAngle: number;
  readonly angle: number;
}

/**
 * The donut's slices from the per-type counts: one slice per type, sweep proportional to its
 * share of `total`, starting at the previous slice's end (0° = top, clockwise). The sweeps
 * sum to exactly 360°. Pure — the component maps them to rotated border-segment views via
 * donutSegments. (The 2 px borders are drawn by the component in `var(--color--text)`:
 * black in light theme, white in dark.)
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
 * Flattens the slices into renderable border-segments of at most 90° each, so the slices
 * together fill the WHOLE ring (a single segment covers only one side of a rounded view).
 * A slice of sweep θ becomes ceil(θ / 90°) segments laid end to end; every rendered segment
 * but the very last carries a 1° overlap so the joints show no seam. Pure — the component
 * only maps segments to rotated views.
 */
export function donutSegments(slices: readonly DonutSlice[]): DonutSegment[] {
  const out: DonutSegment[] = [];
  for (const slice of slices) {
    const n = Math.max(1, Math.ceil(slice.angle / MAX_SEGMENT_DEG));
    for (let i = 0; i < n; i++) {
      out.push({
        type: slice.type,
        color: slice.color,
        startAngle: slice.startAngle + (slice.angle / n) * i,
        angle: slice.angle / n,
      });
    }
  }
  return out.map((seg, i) => (i < out.length - 1 ? { ...seg, angle: seg.angle + OVERLAP_DEG } : seg));
}

/**
 * The angles (degrees, 0 = top, clockwise) at which a separator line is drawn: each slice's
 * start, i.e. every boundary between two slices. Pure — the component renders one 2 px
 * radial line per boundary, ON TOP of the slices so the separators stay visible.
 */
export function sliceBoundaries(slices: readonly DonutSlice[]): number[] {
  return slices.map((s) => s.startAngle);
}
