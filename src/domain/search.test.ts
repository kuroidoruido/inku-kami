import { expect, test } from 'vitest';
import type { PalItem } from './pal.ts';
import { parseQuery, searchItems } from './search.ts';

let line = 0;
function item(title: string, extra: Partial<PalItem> = {}): PalItem {
  return { status: 'TO_READ', title, authors: [], extra: {}, origin: { file: '2025.md', line: ++line }, ...extra };
}

// The user's example library.
const IKIGAI = item('Ikigami Tome 1', { type: 'manga' });
const TOM = item('Tom Sawyer', {
  type: 'biographie',
  boughtState: 'occasion',
  authors: ['Marc Aurèle', 'Stendhal'],
  ended: '2022-12-21',
});
const BOOKS = [IKIGAI, TOM];

test('parseQuery: tag markers and the book-type alias; plain text is not a tag', () => {
  expect(parseQuery('((manga))')).toEqual({ key: 'type', marker: 'type', value: 'manga' });
  expect(parseQuery('[[neuf]]')).toEqual({ key: 'bought-state', marker: 'bought-state', value: 'neuf' });
  expect(parseQuery('{Kindle}')).toEqual({ key: 'source', marker: 'source', value: 'Kindle' });
  expect(parseQuery('[book-type = manga]')).toEqual({ key: 'type', marker: 'book-type', value: 'manga' });
  expect(parseQuery('[type = manga]')).toEqual({ key: 'type', marker: 'type', value: 'manga' });
  expect(parseQuery('[ended = 2022-12-21]')).toEqual({ key: 'ended', marker: 'ended', value: '2022-12-21' });
  expect(parseQuery('manga')).toBeNull();
  expect(parseQuery('ikigami tome')).toBeNull();
});

test('searchItems: plain query matches the title, case-insensitive, with the match range', () => {
  const res = searchItems(BOOKS, 'M');
  // "m" is in "Tome" (Ikigai) and in "Tom" (Tom Sawyer) → both, as substrings.
  expect(res.map((r) => r.item.title)).toEqual(['Ikigami Tome 1', 'Tom Sawyer']);
  const tom = res.find((r) => r.item.title === 'Tom Sawyer');
  expect(tom?.titleMatch).toEqual({ start: 2, length: 1 }); // the "m" of "Tom"
  expect(tom?.tagMatch).toBeUndefined();
  expect(searchItems(BOOKS, 'sawyer').map((r) => r.item.title)).toEqual(['Tom Sawyer']);
  expect(searchItems(BOOKS, 'SAW')).toHaveLength(1);
});

test('searchItems: ((manga)) and [book-type = manga] both match only the manga book, as a tag', () => {
  for (const q of ['((manga))', '[book-type = manga]', '[type = MANGA]']) {
    const res = searchItems(BOOKS, q);
    expect(res.map((r) => r.item.title)).toEqual(['Ikigami Tome 1']);
    expect(res[0].tagMatch?.key).toBe('type');
    expect(res[0].tagMatch?.range).toEqual({ start: 0, length: 'manga'.length });
    expect(res[0].titleMatch).toBeUndefined();
  }
});

test('searchItems: [[..]] matches the bought-state, [k = v] the fields and extra keys', () => {
  expect(searchItems(BOOKS, '[[occasion]]').map((r) => r.item.title)).toEqual(['Tom Sawyer']);
  expect(searchItems(BOOKS, '[ended = 2022-12-21]').map((r) => r.item.title)).toEqual(['Tom Sawyer']);
  expect(searchItems(BOOKS, '[auteur = stendhal]').map((r) => r.item.title)).toEqual(['Tom Sawyer']);
  expect(searchItems(BOOKS, '{kindle}')).toEqual([]);
  const withExtra = [item('X', { extra: { 'my-key': 'hello' } })];
  expect(searchItems(withExtra, '[my-key = hell]').map((r) => r.item.title)).toEqual(['X']);
});

test('searchItems: empty or blank query returns nothing', () => {
  expect(searchItems(BOOKS, '')).toEqual([]);
  expect(searchItems(BOOKS, '   ')).toEqual([]);
});
