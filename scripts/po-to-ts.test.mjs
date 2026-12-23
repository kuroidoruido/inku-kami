import { expect, test } from 'vitest';
import { evalPluralExpr, parsePluralForms, poItemsToCatalog, renderTs } from './po-to-ts.mjs';

test('evalPluralExpr: french app rule (n==1?0:1)', () => {
  const { expr } = parsePluralForms('nplurals=2; plural=(n==1?0:1);');
  expect(evalPluralExpr(expr, 0)).toBe(1);
  expect(evalPluralExpr(expr, 1)).toBe(0);
  expect(evalPluralExpr(expr, 7)).toBe(1);
});

test('evalPluralExpr: english header (n != 1) yields C-style 0/1 indexes', () => {
  const { expr } = parsePluralForms('nplurals=2; plural=(n != 1);');
  expect(evalPluralExpr(expr, 1)).toBe(0); // singular → msgstr[0]
  expect(evalPluralExpr(expr, 0)).toBe(1);
  expect(evalPluralExpr(expr, 5)).toBe(1);
});

test('evalPluralExpr: arabic 6-form rule', () => {
  const expr = 'n==0 ? 0 : n==1 ? 1 : n==2 ? 2 : n%100>=3 && n%100<=10 ? 3 : n%100>=11 ? 4 : 5';
  expect(evalPluralExpr(expr, 0)).toBe(0);
  expect(evalPluralExpr(expr, 1)).toBe(1);
  expect(evalPluralExpr(expr, 2)).toBe(2);
  expect(evalPluralExpr(expr, 5)).toBe(3);
  expect(evalPluralExpr(expr, 11)).toBe(4);
  expect(evalPluralExpr(expr, 100)).toBe(5);
});

test('poItemsToCatalog: simple + plural entries become dotted sub-keys by category', () => {
  const items = [
    { msgid: '', msgstr: [''], msgid_plural: null },
    { msgid: 'home.title', msgstr: ['Accueil'], msgid_plural: null },
    { msgid: 'search.results', msgstr: ['{count} livre trouvé', '{count} livres trouvés'], msgid_plural: 'search.results' },
    { msgid: 'obsolete.key', msgstr: ['x'], msgid_plural: null, obsolete: true },
  ];
  const catalog = poItemsToCatalog(items, { 'Plural-Forms': 'nplurals=2; plural=(n==1?0:1);' }, 'fr');
  expect(catalog).toEqual({
    'home.title': 'Accueil',
    'search.results.one': '{count} livre trouvé',
    'search.results.other': '{count} livres trouvés',
  });
});

test('renderTs: fr exports the const catalog + CatalogKey; other locales are Partial', () => {
  const fr = renderTs('fr', { 'a.b': 'A', 's.one': 'x', 's.other': 'y' });
  expect(fr).toContain('export const fr = {');
  expect(fr).toContain('export type CatalogKey = keyof typeof fr;');
  expect(fr).toContain('"a.b": "A"');
  const en = renderTs('en', { 'a.b': 'A' });
  expect(en).toContain("import type { CatalogKey } from './fr.ts';");
  expect(en).toContain('Partial<Record<CatalogKey, string>>');
});

test('translationCompletion: share of fr keys present per locale (fr always 100)', async () => {
  const { translationCompletion } = await import('./po-to-ts.mjs');
  const completion = translationCompletion({
    fr: { 'a.b': 'A', 's.one': 'x', 's.other': 'y' },
    en: { 'a.b': 'A', 's.one': 'x' }, // missing s.other → 2/3 → 67
  });
  expect(completion).toEqual({ fr: 100, en: 67 });
});
