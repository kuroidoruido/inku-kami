#!/usr/bin/env node
/**
 * po-to-ts.mjs — generates the bundled translation catalogs from the PO sources.
 *
 *   locales/fr.po  ──►  src/domain/i18n/generated/fr.ts
 *   locales/en.po  ──►  src/domain/i18n/generated/en.ts   (phase 2+; same pipeline)
 *
 * Run with `npm run i18n` before bundling. The app and the tests only ever import the
 * generated TS — PO is parsed here (Node, via the `pofile` package), never at runtime.
 *
 * Mapping:
 * - msgid = the message key (flat, dotted, e.g. "home.section.reading"), msgstr = the text.
 * - Plural entries (msgid_plural + msgstr[0..n]): the `Plural-Forms` header expression is
 *   evaluated per count to find which msgstr index each CLDR category uses, and each form is
 *   emitted as a sub-key: `search.results.one`, `search.results.other`, … (up to 6 for ar).
 * - `{name}` interpolation placeholders pass through verbatim.
 * - The `fr` catalog is the key source of truth: it exports `CatalogKey = keyof typeof fr`;
 *   other locales are typed `Partial<Record<CatalogKey, string>>` so a missing/extra key in a
 *   translation fails typecheck. The runtime fallback (active locale → fr → raw key) is NOT
 *   baked in here — it is resolved by the domain `Translate` service at runtime.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import PO from 'pofile';

const here = dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = join(here, '..', 'locales');
const OUT_DIR = join(here, '..', 'src', 'domain', 'i18n', 'generated');
const BADGES_DIR = join(here, '..', 'badges');

/**
 * CLDR cardinal rules per locale — KEEP IN SYNC with src/domain/i18n/plural-rules.ts
 * (Node cannot import that TS file). Used to name each plural form's category.
 */
const PLURAL_RULES = {
  fr: (n) => (n === 1 ? 'one' : 'other'),
  en: (n) => (n === 1 ? 'one' : 'other'),
};
const DEFAULT_RULE = (n) => (n === 1 ? 'one' : 'other');

/** Tokenize a gettext `plural=` C-like expression. */
function tokenize(expr) {
  const tokens = [];
  const re = /\s*(n|\d+|==|!=|<=|>=|&&|\|\||[()+\-*/%<>?:])/g;
  for (;;) {
    const m = re.exec(expr);
    if (m === null) break;
    tokens.push(m[1]);
  }
  return tokens;
}

/**
 * Evaluate a gettext `plural=` expression for count `n` (ternary, ||, &&, comparisons,
 * + - * / %, parens, `n`). Throws on anything else — we author the headers ourselves.
 */
export function evalPluralExpr(expr, n) {
  const tokens = tokenize(expr);
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  function parseTernary() {
    const cond = parseOr();
    if (peek() === '?') {
      next();
      const a = parseTernary();
      if (next() !== ':') throw new Error('expected :');
      const b = parseTernary();
      return cond ? a : b;
    }
    return cond;
  }
  // C semantics: logical/comparison operators yield 0/1, not JS booleans.
  function parseOr() {
    let v = parseAnd();
    while (peek() === '||') {
      next();
      v = parseAnd() || v ? 1 : 0;
    }
    return v;
  }
  function parseAnd() {
    let v = parseEq();
    while (peek() === '&&') {
      next();
      v = parseEq() && v ? 1 : 0;
    }
    return v;
  }
  function parseEq() {
    let v = parseRel();
    while (peek() === '==' || peek() === '!=') {
      const op = next();
      const r = parseRel();
      v = op === '==' ? Number(v === r) : Number(v !== r);
    }
    return v;
  }
  function parseRel() {
    let v = parseAdd();
    for (;;) {
      const op = peek();
      if (op === '<' || op === '>' || op === '<=' || op === '>=') {
        next();
        const r = parseAdd();
        v = op === '<' ? Number(v < r) : op === '>' ? Number(v > r) : op === '<=' ? Number(v <= r) : Number(v >= r);
      } else return v;
    }
  }
  function parseAdd() {
    let v = parseMul();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const r = parseMul();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  function parseMul() {
    let v = parseUnary();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = next();
      const r = parseUnary();
      v = op === '*' ? v * r : op === '/' ? Math.trunc(v / r) : v % r;
    }
    return v;
  }
  function parseUnary() {
    if (peek() === '!') {
      next();
      return parseUnary() ? 0 : 1;
    }
    if (peek() === '-') {
      next();
      return -parseUnary();
    }
    return parsePrimary();
  }
  function parsePrimary() {
    const t = next();
    if (t === undefined) throw new Error('unexpected end of plural expression');
    if (t === '(') {
      const v = parseTernary();
      if (next() !== ')') throw new Error('expected )');
      return v;
    }
    if (t === 'n') return n;
    if (/^\d+$/.test(t)) return Number(t);
    throw new Error(`unexpected token ${t}`);
  }
  const result = parseTernary();
  if (pos !== tokens.length) throw new Error('trailing tokens in plural expression');
  return result;
}

/** Parse the `Plural-Forms` header: { nplurals, expr }. */
export function parsePluralForms(header) {
  const nplurals = /nplurals\s*=\s*(\d+)/.exec(header ?? '')?.[1];
  const expr = /plural\s*=\s*([^;]+)/.exec(header ?? '')?.[1];
  if (!nplurals || !expr) throw new Error(`missing Plural-Forms header: ${header}`);
  return { nplurals: Number(nplurals), expr: expr.trim() };
}

/**
 * Convert parsed PO items to a flat key→text map. Plural forms become `<msgid>.<category>`
 * sub-keys, each msgstr index mapped to its CLDR category by probing the header expression.
 */
export function poItemsToCatalog(items, headers, locale) {
  const rule = PLURAL_RULES[locale] ?? DEFAULT_RULE;
  const catalog = {};
  for (const item of items) {
    if (item.msgid === '' || item.obsolete) continue;
    if (item.flags?.fuzzy) console.warn(`po-to-ts: fuzzy entry (kept, review it): ${item.msgid}`);
    if (item.msgid_plural) {
      const { nplurals, expr } = parsePluralForms(headers['Plural-Forms']);
      // For each msgstr index, find the smallest count selecting it, then name its category.
      for (let i = 0; i < Math.min(nplurals, item.msgstr.length); i++) {
        const n = Array.from({ length: 1001 }, (_, k) => k).find((k) => evalPluralExpr(expr, k) === i);
        if (n === undefined) {
          console.warn(`po-to-ts: no count selects msgstr[${i}] of ${item.msgid} (${locale}) — skipped`);
          continue;
        }
        catalog[`${item.msgid}.${rule(n)}`] = item.msgstr[i];
      }
    } else {
      catalog[item.msgid] = item.msgstr[0] ?? '';
    }
  }
  return catalog;
}

/** Render one locale's generated TS module. */
export function renderTs(locale, catalog) {
  const entries = Object.keys(catalog)
    .sort()
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(catalog[k])},`)
    .join('\n');
  const header = `// Generated by scripts/po-to-ts.mjs from locales/${locale}.po — do not edit.`;
  if (locale === 'fr') {
    return `${header}\nexport const fr = {\n${entries}\n} as const;\n\n/** Every known message key (the fr catalog is the source of truth). */\nexport type CatalogKey = keyof typeof fr;\n`;
  }
  return `${header}\nimport type { CatalogKey } from './fr.ts';\n\n/** Partial catalog: missing keys fall back to French at runtime (see Translate). */\nexport const ${locale}: Partial<Record<CatalogKey, string>> = {\n${entries}\n};\n`;
}

/**
 * Per-locale translation completion: the share of the `fr` catalog's keys present in each
 * locale's catalog, as integer percentages (fr itself is always 100). Written to
 * badges/translations.json, read by the README's shields.io dynamic badge. It only REPORTS
 * the state — missing keys fall back at runtime and never fail CI.
 */
export function translationCompletion(catalogs) {
  const frKeys = Object.keys(catalogs.fr ?? {});
  const out = {};
  for (const [locale, catalog] of Object.entries(catalogs).sort(([a], [b]) => a.localeCompare(b))) {
    const present = frKeys.filter((k) => catalog[k] !== undefined).length;
    out[locale] = frKeys.length === 0 ? 100 : Math.round((100 * present) / frKeys.length);
  }
  return out;
}

/** Generate every locales/*.po into src/domain/i18n/generated/ + badges/translations.json. */
export function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const catalogs = {};
  for (const file of readdirSync(LOCALES_DIR)
    .filter((f) => f.endsWith('.po'))
    .sort()) {
    const locale = file.replace(/\.po$/, '');
    const parsed = PO.parse(readFileSync(join(LOCALES_DIR, file), 'utf8'));
    const catalog = poItemsToCatalog(parsed.items, parsed.headers, locale);
    catalogs[locale] = catalog;
    writeFileSync(join(OUT_DIR, `${locale}.ts`), renderTs(locale, catalog));
    console.log(`po-to-ts: locales/${file} → src/domain/i18n/generated/${locale}.ts (${Object.keys(catalog).length} keys)`);
  }
  mkdirSync(BADGES_DIR, { recursive: true });
  const completion = translationCompletion(catalogs);
  writeFileSync(join(BADGES_DIR, 'translations.json'), `${JSON.stringify(completion, null, 2)}\n`);
  console.log(
    `po-to-ts: badges/translations.json (${Object.entries(completion)
      .map(([l, p]) => `${l} ${p}%`)
      .join(', ')})`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
