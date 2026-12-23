# readme Specification

## Purpose

Define the user-facing bilingual README: a presentation of the app (not developer docs), in English then French under one `# Inku Kami` title, with screenshots and visual aids that also render acceptably in Komi Store.

## Requirements

### Requirement: Bilingual user-facing README

The system SHALL keep `README.md` as a user-facing presentation of the app in TWO languages in one file: under the `# Inku Kami` title, links to the English and French sections; the English section first, then the French section, each with explicit anchor ids. Each section SHALL contain: badges (latest release version, license, Android platform, per-language translation percentage, Komi Store availability linking to the Komi Store repo), a short commercial intro, a "how it works" SVG diagram, a Get started pointer to the GitHub releases (APK download, with a note that releases shipping an APK are also indexed by Komi Store), and one block per main view (Home, Complete view, Stats, Settings) in an ALTERNATING two-column markdown table — bold view title, then a 2-column table whose image cell holds the screenshot pair (light + dark, side by side at 48% of the cell so they stay small) and whose text cell holds the short commercial text; the image column is on the LEFT for Home, on the RIGHT for Complete view, alternating for the rest. English screenshots in the English section, French screenshots in the French section (`assets/screenshots/{home,pal,stats,settings}-{en,fr}-{light,dark}.png`). A one-line "Developers: see docs/" pointer SHALL close the file.

#### Scenario: Language links jump to the right section

- **WHEN** a reader clicks "Français" under the title
- **THEN** the page jumps to the French section (anchor `#francais`)

#### Scenario: Tables render in Komi Store

- **WHEN** the README is rendered in Komi Store (markdown tables render as grids, as in inkappdev/ink-music's README; SVG and PNG render natively)
- **THEN** each view block shows the two-column table with the screenshot pair and the text side by side

### Requirement: Screenshots captured on the emulator, refresh by confirmation only

The system SHALL store the README screenshots in `assets/screenshots/`, captured on the Android emulator with demo PAL data via `adb exec-out screencap -p`, the app language switched through the /settings language picker. Refreshing the screenshots SHALL require asking the owner first (documented in `docs/codebase.md`); they are indicative, not pixel-perfect.

#### Scenario: Screenshot refresh asks first

- **WHEN** someone wants to regenerate the screenshots
- **THEN** they ask the owner before running the capture; the procedure lives in `docs/codebase.md`

### Requirement: README displays the translations badge

The system SHALL display each locale's translation completion in the README's badge row through shields.io dynamic JSON badges reading the committed `badges/translations.json` via its raw.githubusercontent.com URL (the JSON itself is produced by the i18n pipeline — see the i18n spec; it reports state only and never gates CI).

#### Scenario: Badge shows the real percentage

- **WHEN** `badges/translations.json` holds `"en": 97`
- **THEN** the README badge row renders "en 97%" (and "fr 100%")
