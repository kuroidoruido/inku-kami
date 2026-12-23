# Proposal

## Why

Phase 1 (change `2026-12-23-i18n-extraction`) delivered the full i18n pipeline with the locale locked to French. Phase 2 makes the app actually bilingual: an English catalog (`locales/en.po`) and a locale resolved from the phone's language — French when the phone is French, English otherwise.

## What Changes

- **English catalog**: `locales/en.po` with all 160 keys translated to English (`Plural-Forms: nplurals=2; plural=(n != 1);`), generated to `src/domain/i18n/generated/en.ts` by the existing `npm run i18n` script (typed `Partial<Record<CatalogKey, string>>`).
- **Locale follows the phone**: a new domain port `LocalePort` (`deviceLanguage(): string`) with an `expo-localization` adapter in `src/infrastructure` (new dependency, Expo SDK 58), wired in `src/main.ts` like the other ports. `Translate.locale` is initialized as `deviceLanguage().startsWith('fr') ? 'fr' : 'en'` — French phone → French app, any other language → English app (the fr→raw-key fallback still covers any gap).
- **Tests**: `app-test-setup.ts` provides a fake `LocalePort` returning `'fr'`, so the existing 235 UI tests keep asserting French unchanged; new tests run with `'en'` and assert English (e.g. "Settings", "1 book found" / "0 books found", "Hello").

## Capabilities

### Modified Capabilities

- `i18n`: the locale is no longer locked to French — it follows the phone (fr → `fr`, otherwise `en`), and an English catalog exists (delta in `specs/i18n/spec.md`).

## Impact

- New: `locales/en.po`, `src/domain/ports/locale.port.ts`, `src/infrastructure/…/locale.adapter.ts`, `expo-localization` dependency, `src/domain/i18n/generated/en.ts` (generated).
- Modified: `src/domain/i18n/translate.ts` (locale from `LocalePort`), `src/main.ts` (port wiring), `src/ui/testing/app-test-setup.ts` (fake `LocalePort`), `src/domain/i18n/translate.test.ts` + new English tests.
- Out of scope for now: a manual language picker in /settings, languages other than fr/en.
