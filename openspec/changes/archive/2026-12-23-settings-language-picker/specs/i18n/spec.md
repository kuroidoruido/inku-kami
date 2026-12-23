# Spec Delta

## Purpose

Let the active locale be overridden by a `language` field stored in the PAL repo's `config.json`, applied at startup and on save, with the phone's language as the "system" default.

## MODIFIED Requirements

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
