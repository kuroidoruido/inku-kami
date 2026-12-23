import { expect, test } from 'vitest';
import { makeTranslate } from '../domain/i18n/testing.ts';
import type { PalItem, ReadStatus } from '../domain/pal.ts';
import { fullMenuEntries, type ItemMenuEntry, transitionsMenuEntries } from './pal-menu.ts';

// The real translator with the fr catalog: these UI unit tests keep asserting French labels.
const tr = makeTranslate();
const t = tr.t.bind(tr);

function item(title: string, status: ReadStatus, line: number): PalItem {
  return { status, title, authors: [], extra: {}, origin: { file: '2026.md', line } };
}

const labels = (entries: readonly ItemMenuEntry[]) => entries.map((e) => (e.kind === 'sep' ? '---' : e.label));

/** Separators never lead, never trail, never double. */
function expectCleanSeparators(entries: readonly ItemMenuEntry[]) {
  expect(entries[0]?.kind).not.toBe('sep');
  expect(entries[entries.length - 1]?.kind).not.toBe('sep');
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].kind === 'sep') expect(entries[i - 1].kind).not.toBe('sep');
  }
}

test('transitionsMenuEntries: TO_READ offers only "Déplacer vers En cours", at the bottom', () => {
  const entries = transitionsMenuEntries(item('Livre', 'TO_READ', 5), t);
  expect(entries).toEqual([{ kind: 'item', label: 'Déplacer vers En cours', target: 'READING', position: 'bottom' }]);
});

test('transitionsMenuEntries: READING offers "Finis" then "Abandonnés", both at the bottom', () => {
  const entries = transitionsMenuEntries(item('Livre', 'READING', 3), t);
  expect(entries).toEqual([
    { kind: 'item', label: 'Déplacer vers Finis', target: 'READ', position: 'bottom' },
    { kind: 'item', label: 'Déplacer vers Abandonnés', target: 'ABANDONED', position: 'bottom' },
  ]);
});

test('transitionsMenuEntries: READ and ABANDONED are terminal, the menu is empty', () => {
  expect(transitionsMenuEntries(item('Lu', 'READ', 1), t)).toEqual([]);
  expect(transitionsMenuEntries(item('Abandonné', 'ABANDONED', 2), t)).toEqual([]);
});

test('fullMenuEntries: a middle item gets position moves, transitions, copy and edit, one sep between groups', () => {
  const siblings = [item('Premier', 'READING', 3), item('Second', 'READING', 4), item('Troisième', 'READING', 5)];
  const entries = fullMenuEntries(siblings[1], siblings, t);
  expect(labels(entries)).toEqual([
    'Déplacer vers le haut',
    'Déplacer vers le bas',
    '---',
    'Déplacer vers Finis',
    'Déplacer vers Abandonnés',
    '---',
    'Copier dans le presse-papier',
    '---',
    'Modifier',
  ]);
  expect(entries[0]).toEqual({ kind: 'item', label: 'Déplacer vers le haut', target: 'READING', position: 'top' });
  expect(entries[1]).toEqual({ kind: 'item', label: 'Déplacer vers le bas', target: 'READING', position: 'bottom' });
  expectCleanSeparators(entries);
});

test('fullMenuEntries: haut is hidden for the first item, bas for the last, both for a single item', () => {
  const siblings = [item('Premier', 'TO_READ', 3), item('Second', 'TO_READ', 4)];
  const first = fullMenuEntries(siblings[0], siblings, t);
  expect(labels(first)).toEqual(['Déplacer vers le bas', '---', 'Déplacer vers En cours', '---', 'Copier dans le presse-papier', '---', 'Modifier']);
  const last = fullMenuEntries(siblings[1], siblings, t);
  expect(labels(last)).toEqual(['Déplacer vers le haut', '---', 'Déplacer vers En cours', '---', 'Copier dans le presse-papier', '---', 'Modifier']);
  // Single item of its section: no position group at all, so no leading separator.
  const alone = fullMenuEntries(siblings[0], [siblings[0]], t);
  expect(labels(alone)).toEqual(['Déplacer vers En cours', '---', 'Copier dans le presse-papier', '---', 'Modifier']);
  expectCleanSeparators(alone);
});

test('fullMenuEntries: the reset group appears only on READ/ABANDONED, in place of the empty transition group', () => {
  const read = [item('Livre fini', 'READ', 1)];
  const entries = fullMenuEntries(read[0], read, t);
  expect(labels(entries)).toEqual(['Remettre à En cours', 'Remettre à À lire', '---', 'Copier dans le presse-papier', '---', 'Modifier']);
  expect(entries[0]).toEqual({ kind: 'item', label: 'Remettre à En cours', target: 'READING', position: 'top' });
  expect(entries[1]).toEqual({ kind: 'item', label: 'Remettre à À lire', target: 'TO_READ', position: 'top' });
  expectCleanSeparators(entries);

  const abandoned = [item('Livre abandonné', 'ABANDONED', 2)];
  expect(labels(fullMenuEntries(abandoned[0], abandoned, t))).toEqual(labels(entries));

  // A READING item has no reset group.
  const reading = [item('En cours', 'READING', 3)];
  expect(labels(fullMenuEntries(reading[0], reading, t))).not.toContain('Remettre à En cours');
});

test('fullMenuEntries: an item not found among the siblings gets no position move', () => {
  const orphan = item('Fantôme', 'TO_READ', 99);
  const siblings = [item('Premier', 'TO_READ', 3)];
  const entries = fullMenuEntries(orphan, siblings, t);
  expect(labels(entries)).toEqual(['Déplacer vers En cours', '---', 'Copier dans le presse-papier', '---', 'Modifier']);
  expectCleanSeparators(entries);
});
