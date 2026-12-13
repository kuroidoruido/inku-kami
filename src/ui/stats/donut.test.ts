import { expect, test } from 'vitest';
import { GREY } from '../../domain/workflows/load-stats.ts';
import { donutSegments, donutSlices, sliceBoundaries } from './donut.ts';

test('donutSlices: one slice per type, sweep proportional to its share, cumulative from the top', () => {
  const slices = donutSlices(
    [
      { type: 'roman', count: 20, color: '#e6194b' },
      { type: 'BD', count: 10, color: '#4363d8' },
    ],
    40,
  );
  // roman: 20/40 → 180°, starting at 0; BD: 10/40 → 90°, starting at 180; sweeps sum to 360°.
  expect(slices[0].startAngle).toBe(0);
  expect(slices[0].angle).toBe(180);
  expect(slices[1].startAngle).toBe(180);
  expect(slices[1].angle).toBe(90);
  expect(slices.map((s) => s.color)).toEqual(['#e6194b', '#4363d8']);
});

test('donutSlices: full circle for a single type; empty when total is 0', () => {
  const [only] = donutSlices([{ type: 'roman', count: 5, color: '#e6194b' }], 5);
  expect(only.angle).toBe(360);
  expect(only.startAngle).toBe(0);
  expect(donutSlices([{ type: 'roman', count: 0, color: '#e6194b' }], 0)).toEqual([expect.objectContaining({ angle: 0, startAngle: 0 })]);
  expect(donutSlices([], 0)).toEqual([]);
});

test('donutSegments: every segment is at most 90°, and the segments tile the whole 360° ring', () => {
  // roman 50% (180°), BD 25% (90°), manga 25% (90°) of 8 books.
  const slices = donutSlices(
    [
      { type: 'roman', count: 4, color: '#e6194b' },
      { type: 'BD', count: 2, color: '#4363d8' },
      { type: 'manga', count: 2, color: GREY },
    ],
    8,
  );
  const segments = donutSegments(slices);
  // Pure sweep ≤ 90° per segment (rendered angle adds the 1° overlap, so ≤ 91°).
  expect(segments.every((s) => s.angle <= 91)).toBe(true);
  // 180° slice → 2 segments; 90° slices → 1 each; 4 segments total.
  expect(segments).toHaveLength(4);
  // The segments cover the ring contiguously from 0°: each starts where the previous ended.
  expect(segments[0].startAngle).toBe(0);
  for (let i = 1; i < segments.length; i++) {
    expect(segments[i].startAngle).toBeCloseTo(segments[i - 1].startAngle + segments[i - 1].angle - 1, 5); // minus the 1° overlap
  }
  // roman's two segments cover its full 180° sweep.
  const roman = segments.filter((s) => s.type === 'roman');
  expect(roman[0].startAngle).toBe(0);
  expect(roman[1].startAngle).toBeCloseTo(90, 5);
  expect(roman[0].color).toBe('#e6194b');
});

test('sliceBoundaries: one separator angle per slice start (0° for the first)', () => {
  const slices = donutSlices(
    [
      { type: 'roman', count: 4, color: '#e6194b' },
      { type: 'BD', count: 2, color: '#4363d8' },
      { type: 'manga', count: 2, color: GREY },
    ],
    8,
  );
  expect(sliceBoundaries(slices)).toEqual([0, 180, 270]);
  expect(sliceBoundaries([])).toEqual([]);
});

test('donutSegments: a single full-circle slice becomes four 90° segments', () => {
  const segments = donutSegments(donutSlices([{ type: 'roman', count: 5, color: '#e6194b' }], 5));
  expect(segments).toHaveLength(4);
  expect(segments.every((s) => s.angle <= 91)).toBe(true);
  // Pure sweeps still tile the full circle: starts at 0/90/180/270, last segment closes at 360°.
  expect(segments.map((s) => s.startAngle)).toEqual([0, 90, 180, 270]);
  expect(segments[3].startAngle + segments[3].angle).toBeCloseTo(360, 5);
});
