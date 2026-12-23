import { expect, test } from 'vitest';
import { PLURAL_RULES, pluralCategory } from './plural-rules.ts';

test('fr rule: only exactly 1 is singular (preserves "0 livres trouvés")', () => {
  expect(pluralCategory('fr', 0)).toBe('other');
  expect(pluralCategory('fr', 1)).toBe('one');
  expect(pluralCategory('fr', 2)).toBe('other');
  expect(pluralCategory('fr', 150)).toBe('other');
});

test('unknown locale falls back to the default (English-shaped) rule', () => {
  expect(pluralCategory('xx', 1)).toBe('one');
  expect(pluralCategory('xx', 0)).toBe('other');
});

test('a 6-category rule shape (Arabic) selects every category', () => {
  // The rule a future `ar` entry would use; registered ad hoc here to prove the mechanism.
  PLURAL_RULES.ar = (n) => (n === 0 ? 'zero' : n === 1 ? 'one' : n === 2 ? 'two' : n % 100 >= 3 && n % 100 <= 10 ? 'few' : n % 100 >= 11 ? 'many' : 'other');
  expect(pluralCategory('ar', 0)).toBe('zero');
  expect(pluralCategory('ar', 1)).toBe('one');
  expect(pluralCategory('ar', 2)).toBe('two');
  expect(pluralCategory('ar', 3)).toBe('few');
  expect(pluralCategory('ar', 10)).toBe('few');
  expect(pluralCategory('ar', 11)).toBe('many');
  expect(pluralCategory('ar', 99)).toBe('many');
  expect(pluralCategory('ar', 100)).toBe('other');
  delete PLURAL_RULES.ar;
});
