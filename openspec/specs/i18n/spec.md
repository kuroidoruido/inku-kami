# i18n Specification

## Purpose

Provide the complete internationalization pipeline of the app: a domain translation feature called by the UI, PO catalogs as the translator-facing source of truth, and the extraction of 100% of the displayed strings — with zero visual change in phase 1 (the app still renders French).

## Requirements

### Requirement: Translation is a domain feature called by the UI; the rest of the domain manages only message keys

The system SHALL expose translation through an `@Injectable()` use case `Translate` in `src/domain/i18n/translate.ts`, exposing `t(key, params?)` and a `locale` signal. UI components SHALL inject `Translate` and resolve every displayed string through it. Every other domain module SHALL deal only in message keys: `greetingAt` SHALL return a key (e.g. `greeting.morning`), error mappings and status labels SHALL be keys, and any domain error detail surfaced to the user SHALL be mapped to a key on the UI side.

#### Scenario: Greeting is a key in the domain

- **WHEN** the domain computes the greeting
- **THEN** it returns a message key, and the home renders the translated text via `Translate.t(key)`

### Requirement: PO catalog as translator-facing source of truth, generated TS bundled

The system SHALL keep the translation source of truth in `locales/<locale>.po` (msgid = message key, msgstr = translated text; phase 1 ships only `fr.po` with the current French strings). The system SHALL provide `scripts/po-to-ts.mjs` (using the `pofile` devDependency, run via `npm run i18n`) generating `src/domain/i18n/generated/<locale>.ts` as an `as const` flat dotted-key object plus a derived `CatalogKey` union type from the `fr` catalog, so `Translate.t` only accepts known keys at compile time. Generated files SHALL be ignored by Biome. The app and tests SHALL only consume the generated TS (Metro/Vitest), never parse PO at runtime.

#### Scenario: Adding a language later

- **WHEN** a new `locales/en.po` is added and `npm run i18n` runs
- **THEN** `src/domain/i18n/generated/en.ts` is produced, typed against `CatalogKey`, so a missing or extra key fails typecheck

### Requirement: Key naming and interpolation

The system SHALL name keys `<screen>.<element>` (e.g. `home.section.reading`, `settings.profile.title`); plural forms SHALL be sub-keys by CLDR category (`search.results.one`, `search.results.other`, …). `t(key, params)` SHALL substitute `{name}` placeholders with `params`.

#### Scenario: Interpolated count

- **WHEN** `t('home.section.readingCount', { count: 5 })` is called with catalog value "En cours, {count} livres"
- **THEN** the result is "En cours, 5 livres"

### Requirement: Plurals via per-locale CLDR rules

The system SHALL select the plural sub-key with an embedded per-locale cardinal rule `pluralCategory(locale, n)` returning a CLDR category (`zero|one|two|few|many|other`) — NOT `Intl.PluralRules`. The `fr` rule SHALL be `n === 1 → 'one'`, else `'other'` (preserving the current "0 livres trouvés"). Languages with more categories (e.g. Arabic, 6) SHALL be supported by adding one rule line and one PO file with `nplurals=6`, yielding up to 6 sub-keys.

#### Scenario: French plural keeps the current rendering

- **WHEN** `t('search.results', { count: 0 })` runs with locale `fr`
- **THEN** the `other` form is used ("0 livres trouvés"), and with `count: 1` the `one` form ("1 livre trouvé")

#### Scenario: Arabic-style locale

- **WHEN** a locale with 6 plural categories is added with its rule
- **THEN** counts 0, 1, 2, 3–10, 11–99 and the rest select `zero`, `one`, `two`, `few`, `many`, `other` respectively

### Requirement: Fallback — active locale, then French, then the raw key

The system SHALL resolve `t(key, params)` by looking up the key in the active locale's catalog first; if missing, in the French catalog; if still missing, the raw key itself SHALL be returned.

#### Scenario: Missing key in active language

- **WHEN** the active locale is not `fr` and a key exists only in `fr`
- **THEN** the French text is displayed

### Requirement: Phase 1 — locale locked to French, zero visual change

The system SHALL lock `locale` to `'fr'` in phase 1 (no language picker, no `en.po`). 100% of the displayed strings (labels, section titles, placeholders, accessibility labels, error messages, toasts, hints, button labels) SHALL be extracted to `locales/fr.po` and rendered through `Translate`, producing byte-identical French to before.

#### Scenario: App unchanged visually

- **WHEN** the app runs after the extraction
- **THEN** every screen renders exactly the same French text as before the change

### Requirement: Exclusions — commit messages, logs, PAL data, docs stay untranslated

The system SHALL NOT translate git commit messages, log lines, PAL file content, or any `.md` documentation (docs remain 100% English; only the display is translated).

#### Scenario: Commit messages unchanged

- **WHEN** a book is added after the extraction
- **THEN** the git commit message format is exactly as before (English technical format)

### Requirement: Test conventions

The system SHALL assert message KEYS in domain service tests (greeting, error mappings, menus), French output in `Translate` tests (interpolation, plurals, fallback chain), and rendered French in UI component tests (real `Translate` with the `fr` catalog in the test setup).

#### Scenario: Domain test asserts a key

- **WHEN** the greeting function is unit-tested
- **THEN** the test expects `greeting.morning` / `greeting.evening`, not "Bonjour" / "Bonsoir"
