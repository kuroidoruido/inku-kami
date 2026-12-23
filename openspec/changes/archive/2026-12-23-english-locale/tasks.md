# Tasks

## 1. Locale port + adapter

- [x] 1.1 Add `expo-localization` dependency (Expo SDK 58)
- [x] 1.2 `src/domain/ports/locale.port.ts`: `LocalePort` with `deviceLanguage(): string` (pure domain port)
- [x] 1.3 `src/infrastructure/locale.adapter.ts`: `ExpoLocalizationAdapter` over `getLocales()[0].languageCode` (fallback `'fr'` when unavailable); wire in `src/main.ts`

## 2. English catalog

- [x] 2.1 `locales/en.po`: all 160 keys translated to English, header `Plural-Forms: nplurals=2; plural=(n != 1);`
- [x] 2.2 Run `npm run i18n` → `src/domain/i18n/generated/en.ts` (typed `Partial<Record<CatalogKey, string>>`); verify typecheck catches a deliberately missing key, then regenerate clean

## 3. Translate follows the phone

- [x] 3.1 `translate.ts`: inject `LocalePort`, initialize `locale = signal(deviceLanguage().startsWith('fr') ? 'fr' : 'en')`; register the port's fake in `src/ui/testing/app-test-setup.ts` (`'fr'` by default, overridable)
- [x] 3.2 `translate.test.ts`: mapping cases (`'fr'`/`'fr-FR'` → fr; `'en'`/`'de'` → en), English plural (`0 books found`, `1 book found`), fr fallback for a key missing in `en`

## 4. English UI tests

- [x] 4.1 New test file (or additions) rendering with `LocalePort` = `'en'`: nav "Settings", home greeting "Hello, Camille!", search "1 book found" / "0 books found", a /settings label — asserting English
- [x] 4.2 Existing 235 tests unchanged and green with the `fr` fake

## 5. Verification

- [x] 5.1 `npm test`, `npm run typecheck` (ngc AOT), `npm run lint` all green

## Workflow follow-up

- After implementation: verify, then archive (MODIFIED requirement merged into `openspec/specs/i18n/spec.md`).
