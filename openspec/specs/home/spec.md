# home Specification

## Purpose

Describes the `/home` screen: the time-of-day greeting, the collapsible "En cours" and "À lire" sections of the current PAL year with their item rows, the per-item action menu, and the "Voir plus" navigation to `/pal`.

## Requirements

### Requirement: Time-of-day greeting

The system SHALL greet with "Bonjour, {username} !" before 18:00 local time and "Bonsoir, {username} !" from 18:00, using the display name from `<root>/config.json`'s `username` first, falling back to the connection's repo username, with French typography (narrow no-break space before `!`).

#### Scenario: Evening greeting

- **WHEN** the device clock is 18:00 or later and the username is `Camille`
- **THEN** the home shows "Bonsoir, Camille !"

### Requirement: Current-year sections

The system SHALL show two collapsible sections from the current PAL year: "En cours" (READING) then "À lire" (TO READ), both open by default, each header showing the title, the item count, and a triangle (◀ collapsed, ▼ open); a missing file or no items means the section is not shown.

#### Scenario: Empty section hidden

- **WHEN** the current PAL year has no READING items
- **THEN** the "En cours" section is not displayed

### Requirement: "À lire" capped at 10 with Voir plus

The system SHALL list only the first 10 items of "À lire" (the header still counts all of them) and end the section with a "Voir plus" button navigating to `/pal`.

#### Scenario: Cap and count

- **WHEN** "À lire" contains 25 items
- **THEN** 10 rows are listed, the header shows 25, and a "Voir plus" button is present

### Requirement: Item row rendering

The system SHALL render each item line with its title and, when present, authors, type and source — the source only when it differs from the implicit `source` tag of config.json — with a rounded vertical bar on the left colored by the book type's `colors.type` entry (transparent when the type has no color).

#### Scenario: Implicit source hidden

- **WHEN** an item's source equals the implicit `source` of config.json's `implicitTags`
- **THEN** the source is not shown in the item's meta line

### Requirement: Per-item action menu with optimistic move

The system SHALL give each item line a ⋮ button (accessibility label "Actions pour {titre}") opening a modal menu of the available state transitions ("Déplacer vers {état}"); choosing one SHALL move the item optimistically, then commit and sync, reloading the PAL when the sync ends and reverting with an error line on failure.

#### Scenario: Move from home

- **WHEN** the user chooses "Déplacer vers en cours" on a TO READ item from `/home`
- **THEN** the item appears in "En cours" immediately, with `[started = <today>]` stamped by the write

### Requirement: Live refresh after sync

The system SHALL reload the shown PAL when a sync completes, so pulled changes appear on `/home` without relaunching.

#### Scenario: Remote change appears

- **WHEN** a background sync pulls a new item into TO READ
- **THEN** the home list shows the new item without relaunch
