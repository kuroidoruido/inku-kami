import { expect, test } from 'vitest';
import { GREY } from '../../domain/workflows/load-stats.ts';
import { donutDashes, donutSlices } from './donut.ts';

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

test('donutDashes: each slice becomes a dash of the circumference, offset to its start, with a separator gap', () => {
  // The 2026 test-store shape: manga 3/8 (135°), roman 3/8 (135°), BD 2/8 (90°).
  const slices = donutSlices(
    [
      { type: 'manga', count: 3, color: '#f58231' },
      { type: 'roman', count: 3, color: '#bfef45' },
      { type: 'BD', count: 2, color: '#911eb4' },
    ],
    8,
  );
  const r = 40;
  const c = 2 * Math.PI * r;
  const gap = 2; // viewBox units
  const dashes = donutDashes(slices, r, gap);
  // manga: dash length = 135/360*C minus the gap; the extra 3/4*C puts 0° at the top
  // (a circle's dash pattern starts at 3 o'clock), so the first offset is -3/4*C.
  expect(dashes[0].dasharray).toBe(`${(135 / 360) * c - gap} ${c - ((135 / 360) * c - gap)}`);
  expect(dashes[0].dashoffset).toBeCloseTo(-0.75 * c, 5);
  expect(dashes[1].dashoffset).toBeCloseTo((-135 / 360) * c - 0.75 * c, 5);
  expect(dashes[2].dashoffset).toBeCloseTo((-270 / 360) * c - 0.75 * c, 5);
  expect(dashes.map((d) => d.color)).toEqual(['#f58231', '#bfef45', '#911eb4']);
  // Dashes + gaps still cover the whole circumference.
  const totalDash = dashes.reduce((a, d) => a + Number(d.dasharray.split(' ')[0]), 0);
  expect(totalDash).toBeCloseTo(c - 3 * gap, 5);
});

test('donutDashes: a single full-circle slice covers everything except one gap; empty when no slices', () => {
  const [dash] = donutDashes(donutSlices([{ type: 'roman', count: 5, color: GREY }], 5), 40, 2);
  const c = 2 * Math.PI * 40;
  expect(Number(dash.dasharray.split(' ')[0])).toBeCloseTo(c - 2, 5);
  expect(donutDashes([], 40, 2)).toEqual([]);
});
