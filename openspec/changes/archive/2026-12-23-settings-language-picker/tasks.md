# Tasks

## 1. Domain: language preference in config.json

- [x] 1.1 `src/domain/commit-message.ts`: add `languageCommitMessage(rootPath)` → `chore(inku-kami): update language` (or `chore(<rootPath>): update language` in a subfolder), same rule as `updateUsernameCommitMessage`
- [x] 1.2 `src/domain/workflows/save-language.ts`: new `SaveLanguage` use case — `run(language: 'system' | 'fr' | 'en')` reads `<root>/config.json`, writes the `language` field when changed (always stored explicitly), records one pending message via `WriteScheduler`, `refresh.notify()`, then sets `Translate.locale` to the effective locale (`system` → `localeForDeviceLanguage(deviceLanguage())`); io failure → `{ ok: false, error: 'io' }`
- [x] 1.3 `src/domain/workflows/load-home.ts`: expose `language(): Promise<'system' | 'fr' | 'en'>` over the existing private `readConfig()` (absent/unknown → `'system'`)
- [x] 1.4 `src/domain/workflows/apply-stored-locale.ts`: new `ApplyStoredLocale` use case — reads `LoadHome.language()` and sets `Translate.locale`; no connection / unreadable config → leaves the device-language default
- [x] 1.5 Unit tests: `save-language.test.ts`, `apply-stored-locale.test.ts` (change detection, pending message only on change, locale applied, io failure, system/absent fallbacks)

## 2. UI: General section with language picker

- [x] 2.1 `src/ui/settings/general-section.ts`: new `GeneralSectionComponent` (pattern of `implicit-tags-section.ts`) — title + language row (pressable showing current label), two-way `language` model prefilled from `LoadHome.language()`, modal (pattern of `app-item-menu`) listing System first then languages by native name alphabetically (English, Français), check mark on active, pick sets + closes
- [x] 2.2 `src/ui/settings/settings.ts`: insert divider + `<app-general-section [(language)]="language" />` right after the Profil section; call `saveLanguage.run(...)` in `onSave()`; new error key `settings.saveLanguageError`
- [x] 2.3 `src/ui/app.ts`: inject `ApplyStoredLocale`, call once at startup (fire-and-forget) so the stored language applies at boot
- [x] 2.4 UI tests in `src/ui/settings/settings.test.ts`: section rendered after Profil, modal option order (Système, English, Français), pick + save persists and switches locale, English render of the section

## 3. i18n keys and catalogs

- [x] 3.1 `locales/fr.po` + `locales/en.po`: add `settings.general.title`, `settings.general.language`, `settings.general.system`, `settings.saveLanguageError`; run `npm run i18n` to regenerate `src/domain/i18n/generated/*.ts`

## 4. Wiring and docs

- [x] 4.1 `src/main.ts`: register `SaveLanguage`, `ApplyStoredLocale` providers; `src/ui/testing/app-test-setup.ts`: test defaults (language `'system'`)
- [x] 4.2 `docs/file-format.md`: document config.json's optional `language` field (`"system" | "fr" | "en"`, absent = system) and the `chore(inku-kami): update language` commit message

## 5. Verify

- [x] 5.1 `npm test`, `npm run typecheck`, `npm run lint` all green

## Workflow follow-up

- After implementation: verify, then archive (deltas sync into `openspec/specs/settings/spec.md` and `openspec/specs/i18n/spec.md`).
