# Proposal

## Why

The app's locale currently follows only the phone's language (`fr*` → fr, anything else → en). The user wants to override it from the app: a "General" section in `/settings` with a language selector (System / English / Français), applied when tapping "Enregistrer". The chosen language is persisted in the PAL repository's `config.json` (field `language`), so it is committed and synced like `implicitTags` and `colors` — deliberately shared across the user's devices, per the owner's decision (NOT the expo-secure-store).

## What Changes

- `/settings` gains a "Générale"/"General" section right after "Profil": a "Langue"/"Language" row showing the current choice; tapping it opens a modal listing "Système"/"System" first (the only translated option), then every available app language by its native name in alphabetical order (English, Français). Language names themselves are never translated.
- On "Enregistrer", the choice is written to `<root>/config.json`'s `language` field (`"system" | "fr" | "en"`), with one pending commit line `chore(inku-kami): update language` when it changed, and the active locale switches immediately (no app restart — `Translate.locale` is a zoneless signal).
- At startup, the stored `language` is read back from `config.json` and applied (`system`/absent → phone's language as today). Without a cloned repo (onboarding), the phone's language applies.
- New i18n keys `settings.general.title`, `settings.general.language`, `settings.general.system` in `locales/fr.po` and `locales/en.po`.

## Capabilities

### Modified Capabilities

- `settings`: new "General" section with the language picker and its save semantics (delta in `specs/settings/spec.md`).
- `i18n`: locale resolution gains the stored `config.json` override, applied at startup and on save; "system" keeps the phone-language rule (delta in `specs/i18n/spec.md`).

## Impact

- `src/ui/settings/` (new `general-section.ts` component + wiring in `settings.ts`), `src/domain/workflows/` (new `save-language.ts`, `apply-stored-locale.ts`; `load-home.ts` reads `language`), `src/domain/i18n/translate.ts` (locale resolution), `src/domain/commit-message.ts` (language commit message), `src/main.ts`, `src/ui/testing/app-test-setup.ts`, `locales/*.po` + regenerated catalogs, `docs/file-format.md` (config.json `language` field). Tests: domain unit tests + UI tests in `settings.test.ts`.
