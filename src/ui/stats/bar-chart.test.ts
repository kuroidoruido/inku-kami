import { expect, test } from 'vitest';
import { barHeightPct, maxBarCount } from './bar-chart.ts';

test('maxBarCount: the tallest bar across all years (read or abandoned)', () => {
  expect(
    maxBarCount([
      { year: 2025, read: 2, abandoned: 1 },
      { year: 2026, read: 0, abandoned: 0 },
      { year: 2027, read: 1, abandoned: 5 },
    ]),
  ).toBe(5);
});

test('maxBarCount: falls back to 1 when every count is 0 (no division by zero)', () => {
  expect(maxBarCount([{ year: 2026, read: 0, abandoned: 0 }])).toBe(1);
  expect(maxBarCount([])).toBe(1);
});

test('barHeightPct: count / max * 100', () => {
  expect(barHeightPct(5, 5)).toBe(100);
  expect(barHeightPct(1, 4)).toBe(25);
  expect(barHeightPct(0, 1)).toBe(0);
});
