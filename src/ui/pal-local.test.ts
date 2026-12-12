import { expect, test } from 'vitest';
import type { PalItem, ReadStatus } from '../domain/pal.ts';
import type { PalData } from '../domain/workflows/load-home.ts';
import { applyLocalAdd, applyLocalMove, applyLocalMoveAt } from './pal-local.ts';

function item(title: string, status: ReadStatus, line: number): PalItem {
  return { status, title, authors: [], extra: {}, origin: { file: '2026.md', line } };
}

function palData(): PalData {
  return {
    year: '2026',
    read: [item('Lu', 'READ', 3)],
    abandoned: [item('Abandonné', 'ABANDONED', 6)],
    reading: [item('En cours', 'READING', 9)],
    toRead: [item('À lire 1', 'TO_READ', 12), item('À lire 2', 'TO_READ', 13)],
    implicitSource: null,
  };
}

const titles = (list: PalItem[]) => list.map((i) => i.title);

test('applyLocalMove to another status at the bottom: the item leaves its list and lands last in the target', () => {
  const pal = palData();
  const next = applyLocalMove(pal, pal.toRead[0], 'READING', 'bottom');
  expect(titles(next.reading)).toEqual(['En cours', 'À lire 1']);
  expect(titles(next.toRead)).toEqual(['À lire 2']);
  expect(titles(next.read)).toEqual(['Lu']);
  expect(titles(next.abandoned)).toEqual(['Abandonné']);
  expect(next.reading[1].status).toBe('READING');
  expect(next.reading[1].origin).toEqual({ file: '2026.md', line: 12 });
  // the shown pal is not mutated
  expect(titles(pal.toRead)).toEqual(['À lire 1', 'À lire 2']);
  expect(titles(pal.reading)).toEqual(['En cours']);
});

test('applyLocalMove to another status at the top: the item lands first in the target', () => {
  const pal = palData();
  const next = applyLocalMove(pal, pal.toRead[1], 'READ', 'top');
  expect(titles(next.read)).toEqual(['À lire 2', 'Lu']);
  expect(titles(next.toRead)).toEqual(['À lire 1']);
  expect(next.read[0].status).toBe('READ');
});

test('applyLocalMove within the same status reorders: top puts the item first, bottom last', () => {
  const pal = palData();
  expect(titles(applyLocalMove(pal, pal.toRead[0], 'TO_READ', 'top').toRead)).toEqual(['À lire 1', 'À lire 2']);
  expect(titles(applyLocalMove(pal, pal.toRead[0], 'TO_READ', 'bottom').toRead)).toEqual(['À lire 2', 'À lire 1']);
});

test('applyLocalAdd parses the typed line and inserts it at the top or the bottom of the à lire list', () => {
  const pal = palData();
  const top = applyLocalAdd(pal, 'Nouveau livre ((roman)) [auteur = Ada]', 'top');
  expect(titles(top.toRead)).toEqual(['Nouveau livre', 'À lire 1', 'À lire 2']);
  const added = top.toRead[0];
  expect(added.status).toBe('TO_READ');
  expect(added.type).toBe('roman');
  expect(added.authors).toEqual(['Ada']);
  expect(added.origin).toEqual({ file: '2026.md', line: 3 });
  const bottom = applyLocalAdd(pal, 'Nouveau livre', 'bottom');
  expect(titles(bottom.toRead)).toEqual(['À lire 1', 'À lire 2', 'Nouveau livre']);
  expect(titles(pal.toRead)).toEqual(['À lire 1', 'À lire 2']);
});

test('applyLocalAdd with an unparseable (blank) text returns the pal unchanged', () => {
  const pal = palData();
  expect(applyLocalAdd(pal, '', 'top')).toBe(pal);
  expect(applyLocalAdd(pal, '   ', 'bottom')).toBe(pal);
});

test('applyLocalMoveAt places the item at the index of its own section, indexes counted without it', () => {
  const pal = palData();
  pal.toRead = [item('A', 'TO_READ', 5), item('B', 'TO_READ', 6), item('C', 'TO_READ', 7)];
  const next = applyLocalMoveAt(pal, pal.toRead[0], 'TO_READ', 1);
  expect(next.toRead.map((i) => i.title)).toEqual(['B', 'A', 'C']);
  // Past the end: last.
  expect(applyLocalMoveAt(pal, pal.toRead[0], 'TO_READ', 99).toRead.map((i) => i.title)).toEqual(['B', 'C', 'A']);
});

test('applyLocalMoveAt into another section inserts at the index and updates the status', () => {
  const pal = palData();
  pal.toRead = [item('A', 'TO_READ', 5), item('B', 'TO_READ', 6)];
  pal.reading = [item('C', 'READING', 3)];
  const next = applyLocalMoveAt(pal, pal.toRead[0], 'READING', 0);
  expect(next.reading.map((i) => i.title)).toEqual(['A', 'C']);
  expect(next.reading[0].status).toBe('READING');
  expect(next.toRead.map((i) => i.title)).toEqual(['B']);
});
