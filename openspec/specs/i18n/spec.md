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

### Requirement: Locale resolution — stored config.json override on top of the phone's language

The system SHALL resolve the active locale from the phone's language through a domain `LocalePort` (adapter over `expo-localization`): a French phone (`languageCode` starting with `fr`) → locale `fr`; ANY other phone language → locale `en`. On top of that, the system SHALL read the optional `language` field of `<root>/config.json` (`"system" | "fr" | "en"`, absent = `"system"`) at app startup and SHALL set `Translate.locale` accordingly (`fr`/`en` → that locale; `system`/absent/unreadable → the phone-language rule). When the user saves a language choice in `/settings`, the system SHALL set `Translate.locale` to the new effective locale immediately (no restart — the locale is a zoneless signal re-rendering every translated string). The English catalog (`locales/en.po` → `src/domain/i18n/generated/en.ts`) SHALL stay the fallback chain active locale → fr → raw key.

#### Scenario: Stored language applies at startup

- **WHEN** `config.json` holds `"language": "en"` and the app starts on a French phone
- **THEN** the app renders English

#### Scenario: System (or absent) follows the phone

- **WHEN** `config.json` holds `"language": "system"` or has no `language` field, on a French phone
- **THEN** the app renders French; on any other phone language, English

#### Scenario: No cloned repo yet

- **WHEN** the app starts before onboarding (no connection info, no config.json)
- **THEN** the phone-language rule applies, unchanged from before

#### Scenario: Save switches the locale live

- **WHEN** the user picks a language in `/settings` and taps "Enregistrer"
- **THEN** every displayed string re-renders in the new locale in the same session, without restarting the app

### Requirement: Exclusions — commit messages, logs, PAL data, docs stay untranslated; README bilingual

The system SHALL NOT translate git commit messages, log lines, PAL file content, or the documentation in `docs/` (100% English; only the app's display is translated). The root `README.md` is the single exception: it is a user-facing presentation, bilingual English (first) then French, under one `# Inku Kami` title with links to each language section (owner decision).

#### Scenario: README is bilingual

- **WHEN** a reader opens `README.md`
- **THEN** the English section comes first under the title links, followed by the French section

#### Scenario: docs/ stays English

- **WHEN** any file under `docs/` is read
- **THEN** it is 100% English, as before

#### Scenario: Commit messages unchanged

- **WHEN** a book is added after the extraction
- **THEN** the git commit message format is exactly as before (English technical format)

### Requirement: Translation completion reported as a committed JSON (badge feed), never a CI gate

The system SHALL have `scripts/po-to-ts.mjs` (run via `npm run i18n`) also write `badges/translations.json` — `{ "<locale>": <pct> }`, the percentage of the `fr` catalog's msgids present in each locale's `locales/<locale>.po` (`fr` itself always 100) — committed to the repo so the README's shields.io dynamic JSON badge (raw.githubusercontent URL) can display it. Missing keys SHALL NOT fail CI: the runtime fallback chain (active locale → fr → raw key) makes them harmless; the JSON only REPORTS the current translation state.

#### Scenario: JSON reflects the real coverage

- **WHEN** `en.po` covers 97% of fr's keys and `npm run i18n` runs
- **THEN** `badges/translations.json` holds `"en": 97` and `"fr": 100`, and CI stays green

#### Scenario: JSON regenerated with the catalogs

- **WHEN** any `locales/*.po` changes and `npm run i18n` runs
- **THEN** both the generated TS catalogs and `badges/translations.json` are rewritten together

#### Scenario: CI commits the regenerated JSON with [skip ci] — no CI loop

- **WHEN** a change to `locales/*.po` lands on main and CI runs `npm run i18n`, producing a different `badges/translations.json`
- **THEN** the CI job commits and pushes the updated JSON with `[skip ci]` in the commit message (honored by GitHub Actions), so that push triggers NO new workflow run — regenerate → commit → CI → regenerate cannot loop. The badge always reflects main's real translation state without any manual step.

### Requirement: Test conventions

The system SHALL assert message KEYS in domain service tests (greeting, error mappings, menus), French output in `Translate` tests (interpolation, plurals, fallback chain), and rendered French in UI component tests (real `Translate` with the `fr` catalog in the test setup).

#### Scenario: Domain test asserts a key

- **WHEN** the greeting function is unit-tested
- **THEN** the test expects `greeting.morning` / `greeting.evening`, not "Bonjour" / "Bonsoir"
