import { expect, test } from 'vitest';
import {
  addItemToStatus,
  isoDateLocal,
  moveItem,
  moveItemAtIndex,
  moveItemToStatus,
  replaceItemLine,
  withEndedTag,
  withoutEndedTag,
  withStartedTag,
} from './pal-edit.ts';

test('moveItemToStatus moves the line to the end of an existing target section', () => {
  const src = ['## TO READ', '', '- A ((roman))', '- B ((roman))', '', '## READING', '', '- C ((roman))', ''].join('\n');
  // Move line 3 ("- A") to READING: it lands after "- C", at the end of the section.
  const next = moveItemToStatus(src, 3, 'READING');
  expect(next).toBe(['## TO READ', '', '- B ((roman))', '', '## READING', '', '- C ((roman))', '- A ((roman))', ''].join('\n'));
});

test('moveItemToStatus creates a missing target section at the end of the file', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  const next = moveItemToStatus(src, 3, 'ABANDONED');
  expect(next).toBe(['## READING', '', '## ABANDONED', '', '- C ((roman))', ''].join('\n'));
});

test('moveItemToStatus to TO READ uses the "## TO READ" header spelling', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  const next = moveItemToStatus(src, 3, 'TO_READ');
  // The emptied source section keeps its header; the new section is created at EOF.
  expect(next).toBe(['## READING', '', '## TO READ', '', '- C ((roman))', ''].join('\n'));
});

test('moveItemToStatus returns null for a non-item line and keeps the source otherwise', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  expect(moveItemToStatus(src, 1, 'READ')).toBeNull(); // header line
  expect(moveItemToStatus(src, 2, 'READ')).toBeNull(); // blank line
  expect(moveItemToStatus(src, 99, 'READ')).toBeNull(); // out of range
});

test('withStartedTag appends [started = <date>] to the item line', () => {
  const src = ['## TO READ', '', '- A ((roman)) [auteur = X]', ''].join('\n');
  expect(withStartedTag(src, 3, '2026-06-10')).toBe(['## TO READ', '', '- A ((roman)) [auteur = X] [started = 2026-06-10]', ''].join('\n'));
});

test('withStartedTag never overwrites an existing started tag', () => {
  const src = ['## TO READ', '', '- A ((roman)) [started = 2026-01-05]', ''].join('\n');
  expect(withStartedTag(src, 3, '2026-06-10')).toBe(src);
});

test('withStartedTag leaves non-item lines unchanged', () => {
  const src = ['## TO READ', '', '- A ((roman))', ''].join('\n');
  expect(withStartedTag(src, 1, '2026-06-10')).toBe(src); // header
  expect(withStartedTag(src, 2, '2026-06-10')).toBe(src); // blank
  expect(withStartedTag(src, 99, '2026-06-10')).toBe(src); // out of range
});

test('withEndedTag appends [ended = <date>] to the item line', () => {
  const src = ['## READING', '', '- A ((roman)) [started = 2026-01-05]', ''].join('\n');
  expect(withEndedTag(src, 3, '2026-06-10')).toBe(['## READING', '', '- A ((roman)) [started = 2026-01-05] [ended = 2026-06-10]', ''].join('\n'));
});

test('withEndedTag REPLACES an existing ended tag (re-read updates the finish date)', () => {
  const src = ['## READING', '', '- A ((roman)) [ended = 2026-01-05]', ''].join('\n');
  expect(withEndedTag(src, 3, '2026-06-10')).toBe(['## READING', '', '- A ((roman)) [ended = 2026-06-10]', ''].join('\n'));
});

test('withoutEndedTag removes the ended tag and keeps the rest of the line', () => {
  const src = ['## READING', '', '- A ((roman)) [started = 2026-01-05] [ended = 2026-06-10]', ''].join('\n');
  expect(withoutEndedTag(src, 3)).toBe(['## READING', '', '- A ((roman)) [started = 2026-01-05]', ''].join('\n'));
});

test('withoutEndedTag is a no-op when there is no ended tag or the line is not an item', () => {
  const src = ['## READING', '', '- A ((roman))', ''].join('\n');
  expect(withoutEndedTag(src, 3)).toBe(src);
  expect(withoutEndedTag(src, 1)).toBe(src); // header
  expect(withoutEndedTag(src, 99)).toBe(src); // out of range
});

test('replaceItemLine replaces the item line content, re-adding the dash', () => {
  const src = ['## TO READ', '', '- A ((roman)) [auteur = X]', '- B ((manga))', ''].join('\n');
  expect(replaceItemLine(src, 3, 'A ((BD)) [auteur = Y]')).toBe(['## TO READ', '', '- A ((BD)) [auteur = Y]', '- B ((manga))', ''].join('\n'));
  // A text that already starts with a dash is kept as-is.
  expect(replaceItemLine(src, 4, '- B ((manga)) [[neuf]]')).toBe(['## TO READ', '', '- A ((roman)) [auteur = X]', '- B ((manga)) [[neuf]]', ''].join('\n'));
  // Non-item lines are rejected.
  expect(replaceItemLine(src, 1, 'X')).toBeNull();
  expect(replaceItemLine(src, 99, 'X')).toBeNull();
});

test('isoDateLocal formats a local date as yyyy-MM-dd', () => {
  expect(isoDateLocal(new Date(2026, 5, 9, 23, 59))).toBe('2026-06-09');
  expect(isoDateLocal(new Date(2026, 0, 5))).toBe('2026-01-05');
});

test('addItemToStatus "top" inserts the line as first item of the section, keeping the blank under the header', () => {
  const src = ['## TO READ', '', '- A ((roman))', '- B ((roman))', ''].join('\n');
  // The typed text has no leading dash; it is added.
  const next = addItemToStatus(src, 'C ((roman))', 'TO_READ', 'top');
  expect(next).toBe(['## TO READ', '', '- C ((roman))', '- A ((roman))', '- B ((roman))', ''].join('\n'));
});

test('addItemToStatus "bottom" appends the line at the end of the section', () => {
  const src = ['## TO READ', '', '- A ((roman))', '', '## READING', '', '- D ((roman))', ''].join('\n');
  const next = addItemToStatus(src, 'C ((roman)) [auteur = X]', 'TO_READ', 'bottom');
  expect(next).toBe(['## TO READ', '', '- A ((roman))', '- C ((roman)) [auteur = X]', '', '## READING', '', '- D ((roman))', ''].join('\n'));
});

test('addItemToStatus creates a missing section at the end of the file', () => {
  const src = ['## READING', '', '- D ((roman))', ''].join('\n');
  const next = addItemToStatus(src, 'C ((roman))', 'TO_READ', 'bottom');
  expect(next).toBe(['## READING', '', '- D ((roman))', '', '## TO READ', '', '- C ((roman))', ''].join('\n'));
});

test('addItemToStatus returns null for blank text and keeps a leading dash as-is', () => {
  const src = ['## TO READ', '', '- A ((roman))', ''].join('\n');
  expect(addItemToStatus(src, '   ', 'TO_READ', 'top')).toBeNull();
  expect(addItemToStatus(src, '- C ((roman))', 'TO_READ', 'top')).toBe(['## TO READ', '', '- C ((roman))', '- A ((roman))', ''].join('\n'));
});

test('moveItem "top" moves the line to the first item of its own section', () => {
  const src = ['## READING', '', '- A ((roman))', '- B ((roman))', '- C ((roman))', ''].join('\n');
  const next = moveItem(src, 5, 'READING', 'top'); // "- C" to the top
  expect(next).toBe(['## READING', '', '- C ((roman))', '- A ((roman))', '- B ((roman))', ''].join('\n'));
});

test('moveItem "bottom" within the same section appends at the end of it', () => {
  const src = ['## READING', '', '- A ((roman))', '- B ((roman))', ''].join('\n');
  const next = moveItem(src, 3, 'READING', 'bottom');
  expect(next).toBe(['## READING', '', '- B ((roman))', '- A ((roman))', ''].join('\n'));
});

test('moveItemAtIndex inserts the line at the given index of an existing section', () => {
  const src = ['## TO READ', '', '- A ((roman))', '- B ((roman))', '- C ((roman))', ''].join('\n');
  // Move line 3 ("- A") to index 1 of TO READ: between B and C (indexes counted without A).
  const next = moveItemAtIndex(src, 3, 'TO_READ', 1);
  expect(next).toBe(['## TO READ', '', '- B ((roman))', '- A ((roman))', '- C ((roman))', ''].join('\n'));
});

test('moveItemAtIndex at index 0 lands before the first item, keeping the blank under the header', () => {
  const src = ['## TO READ', '', '- A ((roman))', '- B ((roman))', ''].join('\n');
  const next = moveItemAtIndex(src, 4, 'TO_READ', 0);
  expect(next).toBe(['## TO READ', '', '- B ((roman))', '- A ((roman))', ''].join('\n'));
});

test('moveItemAtIndex past the end lands after the last item; into another section at the index', () => {
  const src = ['## TO READ', '', '- A ((roman))', '- B ((roman))', '', '## READING', '', '- C ((roman))', ''].join('\n');
  expect(moveItemAtIndex(src, 3, 'TO_READ', 99)).toBe(
    ['## TO READ', '', '- B ((roman))', '- A ((roman))', '', '## READING', '', '- C ((roman))', ''].join('\n'),
  );
  expect(moveItemAtIndex(src, 3, 'READING', 0)).toBe(
    ['## TO READ', '', '- B ((roman))', '', '## READING', '', '- A ((roman))', '- C ((roman))', ''].join('\n'),
  );
});

test('moveItemAtIndex creates a missing target section at the end of the file', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  const next = moveItemAtIndex(src, 3, 'TO_READ', 0);
  expect(next).toBe(['## READING', '', '## TO READ', '', '- C ((roman))', ''].join('\n'));
});

test('moveItemAtIndex returns null for a non-item line', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  expect(moveItemAtIndex(src, 1, 'READ', 0)).toBeNull();
  expect(moveItemAtIndex(src, 99, 'READ', 0)).toBeNull();
});
