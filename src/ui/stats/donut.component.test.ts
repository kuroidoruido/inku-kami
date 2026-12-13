import { compileCss, render, screen } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { DonutComponent } from './donut.component.ts';

const TYPES = [
  { type: 'roman', count: 3, color: '#e6194b' },
  { type: 'BD', count: 1, color: '#4363d8' },
];

// The :root tokens so var(--color--text) in the [style] bindings resolves instead of being dropped.
const GLOBAL_STYLES = compileCss(':root { --color--text: #101014 }');
// var(--color--text) resolved in the light theme: #101014 black (white #ffffff in dark).
const TEXT_COLOR = 'rgb(16, 16, 20)';

test('donut: 2 px borders around the outer ring and the hole, and a 2 px separator at each slice boundary', async () => {
  await render(DonutComponent, { globalStyles: GLOBAL_STYLES, inputs: { types: TYPES, total: 4 } });

  const outer = screen.getByTestId('donut-outer-border') as unknown as { props: Record<string, unknown> };
  expect(outer.props.borderWidth).toBe(2);
  expect(outer.props.borderColor).toBe(TEXT_COLOR);

  const hole = screen.getByTestId('donut-hole') as unknown as { props: Record<string, unknown> };
  expect(hole.props.borderWidth).toBe(2);
  expect(hole.props.borderColor).toBe(TEXT_COLOR);

  // One separator per type (2 boundaries: 0° and 270°), drawn as 2 px radial lines.
  const separators = screen.getAllByTestId('donut-separator') as unknown as { props: Record<string, unknown> }[];
  expect(separators).toHaveLength(2);
  for (const sep of separators) {
    expect(sep.props.width).toBe(2);
    expect(sep.props.backgroundColor).toBe(TEXT_COLOR);
  }
});

test('donut: a 50% slice renders as two ≤90° segments so the ring stays full', async () => {
  await render(DonutComponent, { globalStyles: GLOBAL_STYLES, inputs: { types: [{ type: 'roman', count: 2, color: '#e6194b' }], total: 4 } });
  // 180° slice → 2 segment views (same testID, different rotations).
  expect(screen.getAllByTestId('donut-slice-roman')).toHaveLength(2);
  // A single slice still gets its separator at 0°.
  expect(screen.getAllByTestId('donut-separator')).toHaveLength(1);
});
