import { signal } from '@angular/core';
import { ColorScheme, Screen } from '@ng-native/device';
import { render, screen } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { registerSvgViews } from '../svg.ts';
import { DonutComponent } from './donut.component.ts';

registerSvgViews();

// A fixed 400 pt-wide window: the donut is 80% of it (320 pt), the hole 20% (80 pt).
const SCREEN_400 = { provide: Screen, useValue: { window: () => ({ width: 400, height: 800 }) } };

const TYPES = [
  { type: 'roman', count: 3, color: '#e6194b' },
  { type: 'BD', count: 1, color: '#4363d8' },
];

// Native color props are wrapped ({ payload, type }); read the payload in assertions.
const colorOf = (node: unknown): string => (node as { props: { stroke?: { payload: string } } }).props.stroke?.payload ?? '';
const LIGHT = { provide: ColorScheme, useValue: { current: signal<'light' | 'dark'>('light') } };
const DARK = { provide: ColorScheme, useValue: { current: signal<'light' | 'dark'>('dark') } };

test('donut (svg): one circle per slice with dasharray/dashoffset, underlay, outer border and hole', async () => {
  await render(DonutComponent, { providers: [LIGHT, SCREEN_400], inputs: { types: TYPES, total: 4 } });

  const donut = screen.getByTestId('donut') as unknown as { props: Record<string, unknown> };
  expect(donut).toBeTruthy();
  // The svg's box is 80% of the 400 pt window = 320 pt (set via [style] and width/height props).
  expect(donut.props.width).toBe(320);
  expect(donut.props.height).toBe(320);
  // The viewBox goes as its native props (the JS wrapper that parses `viewBox` is bypassed):
  // without `align`, the native SvgView does not scale the viewBox and the donut draws at 100 px.
  expect(donut.props.vbWidth).toBe(100);
  expect(donut.props.vbHeight).toBe(100);
  expect(donut.props.align).toBe('xMidYMid');
  const slices = screen.getAllByTestId(/^donut-slice-/) as unknown as { props: Record<string, unknown> }[];
  expect(slices).toHaveLength(2);
  for (const slice of slices) {
    expect(String(slice.props.strokeDasharray).split(' ')).toHaveLength(2); // "dash gap"
    expect(slice.props.transform).toBeUndefined(); // 0° at the top is baked into the dashoffset
  }
  // The underlay circle (text color) shows through the dash gaps: those gaps are the separators.
  expect(colorOf(screen.getByTestId('donut-underlay'))).toBe('#101014'); // light theme
  // Outer border + hole: 2 px in text color; the hole is filled with the bg color.
  const outer = screen.getByTestId('donut-outer-border') as unknown as { props: Record<string, unknown> };
  expect(colorOf(outer)).toBe('#101014');
  expect(outer.props.strokeWidth).toBeCloseTo(0.625, 5); // 2px at size 320 → 2/320*100
  const hole = screen.getByTestId('donut-hole') as unknown as { props: { fill?: { payload: string } } };
  expect(hole.props.fill?.payload).toBe('#f5f5f7'); // light theme bg
});

test('donut (svg): dark theme → white borders, dark hole', async () => {
  await render(DonutComponent, { providers: [DARK, SCREEN_400], inputs: { types: [{ type: 'roman', count: 1, color: '#e6194b' }], total: 1 } });
  expect(colorOf(screen.getByTestId('donut-outer-border'))).toBe('#ffffff');
  const hole = screen.getByTestId('donut-hole') as unknown as { props: { fill?: { payload: string } } };
  expect(hole.props.fill?.payload).toBe('#101014');
});
