import { expect, test } from 'vitest';
import { Translate } from './translate.ts';

// The Translate tests assert FRENCH output (the only tests allowed to): the real fr catalog.

test('t returns the French text of a key', () => {
  const t = new Translate();
  expect(t.t('home.seeMore')).toBe('Voir plus');
  expect(t.t('greeting.morning')).toBe('Bonjour');
});

test('t interpolates {name} placeholders', () => {
  const t = new Translate();
  expect(t.t('home.greeting', { greeting: 'Bonjour', name: 'Camille' })).toBe('Bonjour, Camille !');
  expect(t.t('pal.section.count', { label: 'En cours', count: 3 })).toBe('En cours, 3 livres');
});

test('t keeps unknown placeholders verbatim', () => {
  const t = new Translate();
  expect(t.t('pal.section.count', { label: 'En cours' })).toBe('En cours, {count} livres');
});

test('plural: count 1 → one, count 0 and 2+ → other (fr app rule)', () => {
  const t = new Translate();
  expect(t.t('search.results', { count: 1 })).toBe('1 livre trouvé');
  expect(t.t('search.results', { count: 0 })).toBe('0 livres trouvés');
  expect(t.t('search.results', { count: 5 })).toBe('5 livres trouvés');
});

test('a full plural sub-key also resolves directly', () => {
  const t = new Translate();
  expect(t.t('search.results.other', { count: 2 })).toBe('{count} livres trouvés'.replace('{count}', '2'));
});

test('fallback: a key missing in the active locale falls back to French, then to the raw key', () => {
  const t = new Translate();
  // Simulate a non-fr active locale whose catalog lacks the key (empty catalog registered).
  (t as unknown as { catalogs: Record<string, Record<string, string>> }).catalogs.de = {};
  t.locale.set('de');
  expect(t.t('home.seeMore')).toBe('Voir plus'); // fr fallback
  expect(t.t('missing.key' as never)).toBe('missing.key'); // raw key
  expect(t.t('search.results', { count: 1 })).toBe('1 livre trouvé'); // plural fallback too
});
