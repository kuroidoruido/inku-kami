import { expect, test } from 'vitest';
import { dropTargetAt, type SectionGeometry } from './pal-drag.ts';

const SECTIONS: readonly SectionGeometry[] = [
  { status: 'READ', expanded: false, top: 0, bottom: 100, itemTops: [48] },
  { status: 'READING', expanded: true, top: 100, bottom: 300, itemTops: [148, 212] },
  { status: 'TO_READ', expanded: true, top: 300, bottom: 560, itemTops: [348, 412, 476] },
];

test('dropTargetAt: over an expanded section header gives index 0 of that section', () => {
  expect(dropTargetAt(SECTIONS, 120)).toEqual({ status: 'READING', index: 0 });
});

test('dropTargetAt: between two rows gives the index of the next row', () => {
  // y=380 is past row tops 348 but before 412 -> index 1 of TO_READ.
  expect(dropTargetAt(SECTIONS, 380)).toEqual({ status: 'TO_READ', index: 1 });
});

test('dropTargetAt: over the last row gives index past it (end of section)', () => {
  expect(dropTargetAt(SECTIONS, 500)).toEqual({ status: 'TO_READ', index: 3 });
});

test('dropTargetAt: a collapsed section is never a target', () => {
  expect(dropTargetAt(SECTIONS, 50)).toBeNull();
});

test('dropTargetAt: outside every expanded section returns null (snap back)', () => {
  expect(dropTargetAt(SECTIONS, 999)).toBeNull();
  expect(dropTargetAt([], 100)).toBeNull();
});
