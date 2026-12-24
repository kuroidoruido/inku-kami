# settings Specification

## Purpose

Describes the `/settings` screen: the Profil section, the Implicite tags and Couleurs sections with their save semantics, the Dépôt section with the Sync button and last-sync line, the À propos de section with the debug-mode toggle, and the sticky save button.

## Requirements

### Requirement: Sticky save button

The system SHALL show one sticky "Enregistrer" button at the top saving all settings groups at once. The green "Enregistré." confirmation SHALL appear directly under that button (in the sticky header), not at the bottom of the scroll view — mirroring the sync feedback rendered under the "Sync" button.

#### Scenario: Save persists everything

- **WHEN** the user edits the display name and a color, then taps "Enregistrer"
- **THEN** both config.json changes are written and committed via the pending-messages flow

#### Scenario: Confirmation under the save button

- **WHEN** the user taps "Enregistrer" and the save succeeds
- **THEN** the "Enregistré." confirmation is displayed immediately below the "Enregistrer" button (testID `saved`), visible without scrolling

### Requirement: Profil section

The system SHALL allow changing the display name, written to `<root>/config.json`'s `username` on save.

#### Scenario: Rename

- **WHEN** the user changes the display name and saves
- **THEN** `config.json` holds the new username and the next greeting uses it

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

### Requirement: Implicit tags section

The system SHALL show one row per managed tag (`source`, `bought-state`, `language`), tag type on the left and a checkbox on the right (checked = an implicit value is wanted, revealing a value text field); on save it SHALL update config.json's `implicitTags` and record one pending commit line `implicit tag - update <tag>` per changed tag.

#### Scenario: Toggle a tag

- **WHEN** the user checks `source` with value `Kindle` and saves
- **THEN** `implicitTags.source = "Kindle"` is written and the pending line `implicit tag - update source` is recorded

### Requirement: Colors section

The system SHALL show one group per color group (Type, Source, État d'achat, Langue) with one line per entry and a palette modal per entry; on save it SHALL write config.json's `colors.<group>` and record one pending commit line `color - update <group> <name>` per changed entry (details in the scenarios below).

#### Scenario: Assign a color

- **WHEN** the user picks a color for the type `roman` and saves
- **THEN** config.json holds `colors.type.roman = "#…"` and the pending line `color - update type roman` is recorded

#### Scenario: Group entries

- **WHEN** the Couleurs section renders
- **THEN** the Type group lists the values found in the year files (`((type))` and `[type = …]` forms, defaulting to roman/BD when none), Source/État d'achat/Langue list their respective values plus the implicit tag marked used — each line being the union of used values and saved `colors.<group>` keys, with a colored circle (grey = no color), the name, and an add button per group

#### Scenario: Palette modal and editability

- **WHEN** the user taps a colored circle
- **THEN** a 12-color palette modal opens in 2 rows of 6 with a "Valider" button; the entry name is an editable text field with a trash button only when the value is used in NO book, plain text otherwise

### Requirement: Dépôt section with Sync and last sync

The system SHALL show a Sync button that flushes pending actions (commit → pull --rebase → push), the "Dernier sync" line, and the repo connection info as on `/init`; a successful Sync SHALL also reload the PAL so `/home` shows pulled changes immediately (details in the scenarios below).

#### Scenario: Sync reloads the PAL

- **WHEN** the user taps Sync and the push succeeds
- **THEN** the "Dernier sync" line updates and the home PAL is reloaded with pulled changes

#### Scenario: Empty repo hides last sync

- **WHEN** the repo has no commit yet
- **THEN** the "Dernier sync" line is hidden

#### Scenario: Last sync line

- **WHEN** the repo has commits
- **THEN** the line under the Sync button shows "Dernier sync : yyyy-MM-dd HH:mm" with the committer date of HEAD's newest commit, refreshed after each sync

#### Scenario: Changed repo info reloads the repo

- **WHEN** the user edits the connection info in the Dépôt section and saves
- **THEN** the repo is re-cloned and a new connection entry is saved

### Requirement: À propos de and debug toggle

The system SHALL show the app version from the bundled manifest (the git tag's version in a built APK); 6 consecutive taps on the version within 2 s of each other SHALL toggle debug mode, persisted in the secure store under `inku-kami.debug`, with a system toast; when on, an extra "Développeur" section with an "Introspecter" button SHALL appear, opening `/debug`. That section SHALL also show two status lines for the write pipeline: while the corresponding debounce timer is pending, a countdown — "Commit dans X s" (testID `commit-countdown`, remaining time of the 20 s commit debounce while write actions are pending) and "Push dans X s" (testID `push-countdown`, remaining time of the 60 s push debounce after the last commit (the debounced push runs a full sync: pull --rebase + push)); when no timer is pending, a "nothing pending" message instead — "Pas de commit en attente" (testID `commit-countdown`) / "Pas de push en attente" (testID `push-countdown`). In particular `flush()` (manual Sync, app leaving the foreground, startup) SHALL clear both deadlines, so a stale countdown is never shown — the lines fall back to the "nothing pending" message.

#### Scenario: Enable debug

- **WHEN** the user taps the version 6 times quickly
- **THEN** debug mode is persisted on and the "Développeur" section appears

#### Scenario: Countdowns while timers are pending

- **WHEN** debug mode is on and a write action was recorded less than 20 s ago
- **THEN** the "Développeur" section shows "Commit dans X s" ticking down, and after the
  commit, "Push dans X s" ticking down from 60 s

#### Scenario: "Nothing pending" instead of a countdown when no timer is active

- **WHEN** debug mode is on and no commit / push is pending (in particular after a `flush()` — manual Sync, app leaving the foreground, startup — which clears both deadlines)
- **THEN** the Développeur section shows "Pas de commit en attente" / "Pas de push en attente" instead of a countdown — never a stale countdown

### Requirement: Device test coverage of the Développeur section

The system SHALL have a device test — `src/ui/settings/settings.device.ts`, run inside the
running app on the Android emulator via `npx vitest --project android`, using
`@ng-native/testing/device` — that renders the settings screen and verifies: (a) 6 consecutive
taps on the version toggle debug mode on (persisted via the secure store, with a toast) and
the "Développeur" section (`testID` `debug-section`) appears on the real native views; (b) while
no write-scheduler debounce timer is pending, the `commit-countdown` and `push-countdown`
testIDs render the "Pas de commit en attente" / "Pas de push en attente" fallbacks; (c) after a
recorded write action (with the commit and push debounce deadlines pending), the same testIDs
render "Commit dans X s" / "Push dans X s", and when the commit deadline clears, the commit line
falls back to "Pas de commit en attente" while the push countdown remains.

#### Scenario: Debug toggle and section on a real device

- **WHEN** the settings screen renders on the Android emulator and the version is tapped 6 times
- **THEN** debug mode is persisted on and the "Développeur" section (`debug-section`)
  appears with real native views

#### Scenario: Countdowns and fallbacks on a real device

- **WHEN** debug mode is on and a write action is recorded (commit/push debounce deadlines
  pending)
- **THEN** `commit-countdown` / `push-countdown` render "Commit dans X s" / "Push dans X s"
  on the device, and with no timer pending they render the "Pas de … en attente" fallbacks
