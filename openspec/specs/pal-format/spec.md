# pal-format Specification

## Purpose

Defines the PAL (Pile À Lire / to-read stack) file format: one markdown file per PAL year, its frontmatter, section-based reading statuses, and the item-line grammar with its shortcut normalization, as parsed and written by the app.

## Requirements

### Requirement: One file per PAL year

The system SHALL store each PAL year in a single markdown file named `<year>.md` (e.g. `2026.md`) inside the configured Inku Kami root of the repo.

#### Scenario: Year file naming

- **WHEN** a PAL year is read or written
- **THEN** the file `<root>/<year>.md` is used, where `<year>` is the 4-digit year

### Requirement: Frontmatter carries the PAL-year bounds

The system SHALL read optional YAML frontmatter from the year file, including `startOfYear` and `endOfYear` as ISO `YYYY-MM-DD` dates, because the PAL year does not coincide with the calendar year. Free-form keys are kept uninterpreted.

#### Scenario: Bounds present

- **WHEN** a year file has `startOfYear: 2026-03-01` and `endOfYear: 2027-02-28`
- **THEN** the PAL year covers dates from 2026-03-01 to 2027-02-28 inclusive

#### Scenario: Bounds absent

- **WHEN** a year file has no frontmatter bounds
- **THEN** the bounds default to `01/01/<year>` and `31/12/<year>` for display purposes

### Requirement: Reading status is the level-2 section

The system SHALL treat the `##` section containing an item as the source of truth for its status, with canonical sections `TO READ`, `READING`, `READ`, `ABANDONED`. Any section order SHALL be accepted and unknown sections SHALL be ignored silently.

#### Scenario: Unknown section ignored

- **WHEN** a year file contains a `## WISHLIST` section with items
- **THEN** those items are not parsed as PAL items and no warning is raised

### Requirement: Item-line grammar

The system SHALL parse an item line as `- ` followed by a title and then metadata blocks, where a metadata block is preceded by a mandatory space and is one of `((type))`, `{source}`, `[[bought-state]]`, `[key = value]`.

#### Scenario: Metadata requires a preceding space

- **WHEN** a line is `- Titre((BD))`
- **THEN** `((BD))` is part of the title, not a type metadata

#### Scenario: Parentheses without space stay in the title

- **WHEN** a line is `- Le retour (édition collector) ((roman))`
- **THEN** the title is `Le retour (édition collector)` and the type is `roman`

### Requirement: Shortcut normalization to canonical keys

The system SHALL normalize `((value))` to `type`, `{value}` to `source`, and `[[value]]` to `bought-state`. Single-value keys are `type`, `source`, `bought-state`, `started`, `ended`, `note`; any other repeated key (e.g. `auteur`) SHALL be aggregated into an array, and a repeated single-value key SHALL keep the last value.

#### Scenario: Two authors aggregate

- **WHEN** a line contains `[auteur = X] [auteur = Y]`
- **THEN** the item's authors are `["X", "Y"]`

#### Scenario: Comma is part of the value

- **WHEN** a line contains `[auteur = King, Stephen]`
- **THEN** the single author is `King, Stephen` (never split on comma)

#### Scenario: Unknown keys are kept

- **WHEN** a line contains `[note = 4/5]` or any unknown `[foo = bar]`
- **THEN** the key is preserved as-is for forward compatibility

### Requirement: Lines are preserved as written

The system SHALL normalize metadata to canonical keys in memory when parsing, but SHALL preserve each item's raw line as written in the file: add, move and edit operations rewrite whole lines verbatim (no canonical reformatting to `title ((type)) {source} [[bought-state]] [key = value]…` on write).

#### Scenario: Edit keeps the raw text

- **WHEN** an item's line is `[type = manga] Titre {source}` and the user edits it
- **THEN** the saved line is the user's edited text verbatim, not a reformatted canonical order

### Requirement: Status transition rules with date tags

The system SHALL apply date-tag rules on transitions: moving an item TO `READING` appends `[started = <today>]` (ISO, local date) when it has none and never overwrites an existing `started`; moving from `READING` to `READ` sets `[ended = <today>]`, replacing any existing `ended`; moving to `ABANDONED` removes any `ended` tag.

#### Scenario: Start date preserved

- **WHEN** an item with `[started = 2026-01-10]` is moved again to `READING`
- **THEN** the `started` tag remains `2026-01-10`

#### Scenario: Abandoned removes ended

- **WHEN** a `READING` item with `[ended = 2026-05-01]` is moved to `ABANDONED`
- **THEN** the `ended` tag is removed from its line

### Requirement: Allowed status transitions

The system SHALL allow only these state transitions: `TO READ → READING`, `READING → READ`, `READING → ABANDONED`. `READ` and `ABANDONED` are terminal: no transition FROM them exists in the transition table. (The UI additionally offers "Remettre à En cours" / "Remettre à À lire" menu entries on terminal items — a separate reset action, not a transition — see the pal-editing spec.)

#### Scenario: Terminal states have no transitions

- **WHEN** an item is in `READ` or `ABANDONED`
- **THEN** the transition table offers no "Déplacer vers {état}" entry from it

### Requirement: Current PAL year selection

The system SHALL pick, among `<year-1>.md`, `<year>.md`, `<year+1>.md`, the file whose frontmatter `[startOfYear, endOfYear]` covers today, falling back to the calendar-year file when none matches.

#### Scenario: Covering year wins

- **WHEN** today is 2026-12-15 and `2026.md` declares bounds ending 2027-02-28 while `2027.md` declares bounds starting 2027-03-01
- **THEN** `2026.md` is the current PAL year

#### Scenario: Calendar-year fallback

- **WHEN** no year file's bounds cover today
- **THEN** the file named after the calendar year is used

#### Scenario: Bounds are inclusive on both ends

- **WHEN** today is exactly a file's `startOfYear` (or exactly its `endOfYear`)
- **THEN** that file covers today (the `[startOfYear, endOfYear]` range is inclusive on both ends, ISO dates compared lexicographically)

### Requirement: Inconsistencies are tolerated, never blocking

The system SHALL NOT block or correct inconsistencies such as a `READ` item without `ended`, a `READING` item without `started`, or dates outside the PAL-year bounds or in the future; such items are parsed normally.

#### Scenario: Future date tolerated

- **WHEN** an item carries `[started = 2099-01-01]`
- **THEN** the item is parsed normally and nothing blocks or corrects it
