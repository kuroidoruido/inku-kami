/**
 * CLDR cardinal plural rules, embedded as plain functions — `Intl.PluralRules` is not
 * reliable on Hermes (the app's engine), so the rules live here as data.
 *
 * Each rule maps a count to its CLDR category. Phase 1 ships `fr` with the app's own rule
 * (`n === 1` → 'one'): a deliberate deviation from CLDR (which maps 0 to 'one' in French)
 * that keeps the current rendering byte-identical ("0 livres trouvés"). When real
 * translations land, locales can switch to the strict CLDR rule without touching callers.
 *
 * Adding a language with more categories (e.g. Arabic: zero/one/two/few/many/other) is one
 * line here plus a PO file with `nplurals=6`. Keep in sync with the probe table embedded in
 * scripts/po-to-ts.mjs (Node cannot import this TS file).
 */

/** The CLDR plural categories, in canonical order. */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** A cardinal plural rule: count → category. */
export type PluralRule = (n: number) => PluralCategory;

/** The embedded rules, per locale. */
export const PLURAL_RULES: Record<string, PluralRule> = {
  // App rule, not strict CLDR: only exactly 1 is singular ("0 livres trouvés").
  fr: (n) => (n === 1 ? 'one' : 'other'),
  en: (n) => (n === 1 ? 'one' : 'other'),
};

/** The fallback rule when a locale has none registered (English-shaped). */
const DEFAULT_RULE: PluralRule = (n) => (n === 1 ? 'one' : 'other');

/** The plural category of `n` in `locale` (falls back to the default rule for unknown locales). */
export function pluralCategory(locale: string, n: number): PluralCategory {
  return (PLURAL_RULES[locale] ?? DEFAULT_RULE)(n);
}
