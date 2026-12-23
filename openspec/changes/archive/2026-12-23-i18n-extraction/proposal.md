# Proposal

## Why

The app's user-facing text is hardcoded in French across ~27 files of `src/ui` and a few of `src/domain`. To prepare full internationalization (English first, other languages later), 100% of the DISPLAYED strings must be extracted into standard translation files that non-developer translators can fill in (Weblate, Poedit, Crowdin). This change delivers the entire technical pipeline ONLY: at the end, nothing changes visually — the app still renders French, now resolved through the translation layer.

## What Changes

- **PO catalog as source of truth**: `locales/fr.po` holds every displayed string (msgid = the message key, msgstr = the current French text). No `en.po` yet — adding a language later is just adding one PO file.
- **Generation script**: `scripts/po-to-ts.mjs` (Node, uses the `pofile` devDependency) converts `locales/*.po` into `src/domain/i18n/generated/<locale>.ts` — a `as const` object with flat dotted keys plus a derived `CatalogKey` union type, so unknown keys fail at compile time. Run via `npm run i18n` before bundling; generated files are ignored by Biome.
- **Translation is a DOMAIN feature called by the UI**: an `@Injectable()` `Translate` use case in `src/domain/i18n/translate.ts` (catalogs + `locale` signal locked to `'fr'` in phase 1, `t(key, params?)`). The rest of the domain manages ONLY message keys: `greetingAt` returns a key, error mappings (`CLONE_ERRORS`, status labels, stage strings…) become keys; the UI resolves them through `Translate`.
- **Plurals**: per-locale CLDR cardinal rules (`pluralCategory(locale, n)` → `zero|one|two|few|many|other`, embedded table — `Intl.PluralRules` is not reliable on Hermes), plural entries stored as sub-keys (`search.results.one` / `.other` / … up to 6 for Arabic). The `fr` rule is `n === 1 → one` to preserve the current "0 livres trouvés" rendering (documented deviation from CLDR).
- **Fallback**: a key missing in the active language falls back to the French catalog, then to the raw key.
- **Key naming**: namespaced by screen, e.g. `home.section.reading`, `settings.profile.title`; interpolation with `{name}` placeholders.

## Capabilities

### Added Capabilities

- `i18n`: the translation feature (domain `Translate` use case, PO→TS pipeline, catalogs, fallback, plurals) and the extraction of all displayed strings (delta in `specs/i18n/spec.md`).

## Impact

- New: `locales/fr.po`, `scripts/po-to-ts.mjs`, `src/domain/i18n/` (`translate.ts`, `plural-rules.ts`, `generated/fr.ts`), `pofile` devDependency, `npm run i18n` script, Biome ignore for the generated dir.
- Modified: every UI component with hardcoded text (`home`, `search`, `settings/*`, `pal-year/*`, `pal-menu`, `pal-status`, `init`, `username`, `repo-fields`, `repo-config`, `stats/*`, `debug`, `app.ts` nav items) calls `Translate.t(...)`; `src/domain/greeting.ts` returns keys; `src/main.ts` registers `Translate`; `src/ui/testing/app-test-setup.ts` provides the real `Translate` with the `fr` catalog.
- Tests: domain service tests assert KEYS; `Translate` tests assert French; UI component tests keep asserting rendered French (locale locked to `fr`).
- NOT touched: git commit messages, logs, PAL file data, and all `.md` documentation (docs stay 100% English — only the display is translated).
