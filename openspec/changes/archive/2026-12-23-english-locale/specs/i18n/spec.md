# Spec Delta

## Purpose

Provide the complete internationalization pipeline of the app: a domain translation feature called by the UI, PO catalogs as the translator-facing source of truth, and the extraction of 100% of the displayed strings — with zero visual change in phase 1 (the app still renders French).

## MODIFIED Requirements

### Requirement: Phase 1 — locale locked to French, zero visual change

The system SHALL resolve the active locale from the phone's language through a domain `LocalePort` (adapter over `expo-localization`): a French phone (`languageCode` starting with `fr`) → locale `fr`; ANY other phone language → locale `en`. The system SHALL ship an English catalog (`locales/en.po`, all keys translated, `Plural-Forms: nplurals=2; plural=(n != 1);`) generated to `src/domain/i18n/generated/en.ts` by `npm run i18n`. With `en` active, a key missing in the English catalog SHALL fall back to French at runtime (existing fallback chain: active locale → fr → raw key). No manual language picker is added in this change.

#### Scenario: Phone in French shows French

- **WHEN** the phone's language is `fr` (or `fr-FR`, …)
- **THEN** the app renders French, exactly as in phase 1

#### Scenario: Phone in any other language shows English

- **WHEN** the phone's language is `en`, `de`, `es`, …
- **THEN** the app renders English (e.g. nav "Settings", "Reading, 3 books", "1 book found" / "0 books found", greeting "Hello, Camille!")

#### Scenario: English key missing falls back to French

- **WHEN** the active locale is `en` and a key has no English translation
- **THEN** the French text is displayed (runtime fallback, unchanged)

#### Scenario: Tests stay French by default, English on demand

- **WHEN** the test setup provides a fake `LocalePort` returning `'fr'`
- **THEN** the existing UI tests keep asserting French unchanged; tests providing `'en'` assert English
