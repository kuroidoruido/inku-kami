# Spec Delta

## Purpose

Add a "General" section to `/settings` (right after "Profil") containing a language selector, persisted in the repo's `config.json` and applied on save.

## ADDED Requirements

### Requirement: General section with language picker

The system SHALL show a "Générale"/"General" section on `/settings`, immediately after the "Profil" section, containing one "Langue"/"Language" row whose right side shows the current choice and opens, on tap, a modal listing the options in this fixed order: "Système"/"System" first (the only option translated through the catalogs, key `settings.general.system`), then every available app language sorted alphabetically by its native name ("English", "Français"), each rendered as its native name and NEVER translated. The modal SHALL mark the active option with a check and SHALL close without changing anything on backdrop tap or close request. Picking an option SHALL update the section's selection immediately (modal closes).

#### Scenario: Section placement

- **WHEN** `/settings` renders
- **THEN** the "Générale" section appears between "Profil" and "Implicite tags"

#### Scenario: Options order and labels

- **WHEN** the user taps the language row
- **THEN** the modal lists "Système" (or "System" in English), then "English", then "Français", in that order, with a check on the current choice

#### Scenario: Language names are not translated

- **WHEN** the app locale is `en` and the modal is open
- **THEN** the options read "System", "English", "Français" (only the first is translated)

### Requirement: Language persisted in config.json on save

The system SHALL persist the selected language in `<root>/config.json`'s `language` field (`"system" | "fr" | "en"`, always stored explicitly) when the user taps "Enregistrer"; when the value changed, it SHALL record one pending commit line `chore(inku-kami): update language` (or `chore(<rootPath>): update language` in a subfolder). The active locale SHALL switch immediately on save — no app restart. The section SHALL prefill from the stored `language` (absent = `"system"`).

#### Scenario: Save a language choice

- **WHEN** the user picks "Français" (value `fr`) and taps "Enregistrer"
- **THEN** `config.json` holds `"language": "fr"`, the pending line `chore(inku-kami): update language` is recorded, and the UI renders French immediately

#### Scenario: Saving an unchanged choice records nothing

- **WHEN** the stored language already equals the selection and the user saves
- **THEN** `config.json` is unchanged for `language` and no pending commit line is recorded for it

#### Scenario: System is stored explicitly

- **WHEN** the user picks "Système" and saves
- **THEN** `config.json` holds `"language": "system"` and the locale follows the phone's language
