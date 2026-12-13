# reactive-refresh Specification

## Purpose

Guarantees that every write to the repo — a local edit (PAL item, config) or a sync that pulls third-party changes (manual button, startup, debounced push, background flush) — refreshes ALL mounted views at once, without relaunching the app or re-navigating, so no view ever shows stale data.

## Requirements

### Requirement: Local item writes refresh every mounted view showing PAL data

The system SHALL treat every successful local write of a PAL year file (add, move/reorder, edit) as a refresh event: every mounted view that displays PAL data (home lists, /pal complete view of any shown year) SHALL show the new data immediately, without navigation or reload.

#### Scenario: Move from the complete view shows on the home

- **WHEN** the /pal complete view moves a book to the top of "à lire" and the write succeeds
- **THEN** on returning to /home (kept alive in the native stack) the book is at the top of the "à lire" preview, with no reload

#### Scenario: Move from the home shows in the complete view

- **WHEN** /home moves a book to READ and the write succeeds
- **THEN** the /pal complete view (if mounted) shows the book in the "finis" section at once

### Requirement: Writes refresh /stats indirectly

The system SHALL recompute the /stats screen (finished/abandoned counts, donut slices, legend) immediately after any successful write that changes the terminated books of the shown scope, while /stats is mounted.

#### Scenario: Book moved to READ is counted as finished

- **WHEN** a book is moved to READ from /home or /pal and /stats is mounted on the same scope
- **THEN** the "livres finis" count and the donut update at once, without re-navigating to /stats

### Requirement: Config writes refresh the views showing them

The system SHALL refresh, after a successful write of `config.json` (`colors`, `implicitTags`, `username`), every mounted view showing those values: the left-bar colors and meta lines of the lists, and the /settings sections.

#### Scenario: Color change recolors the lists

- **WHEN** a type color is changed in /settings and saved
- **THEN** the left bars of the matching books on /home and /pal update at once

### Requirement: Every sync is a write and refreshes all mounted views

The system SHALL treat every successful sync — the manual Sync button, the automatic sync at app startup, the debounced push after commits, and the background flush when the app is hidden — as a refresh event when it pulled changes: every mounted view SHALL show the pulled data immediately. This covers changes made by third parties on the server.

#### Scenario: Debounced push pulls third-party changes

- **WHEN** the debounced push (pull --rebase + push) runs after local commits and the pull brings a third-party change to a PAL file
- **THEN** every mounted view showing that file's data refreshes at once

#### Scenario: Background flush pulls third-party changes

- **WHEN** the app is hidden and the background flush pulls a third-party change
- **THEN** on returning to the app, every mounted view shows the pulled data without any manual sync

### Requirement: Single shared refresh channel

The system SHALL implement the refresh through one shared signal store (the `PalDataStore` pattern) that (a) every successful write use case updates, and (b) every sync path updates after a successful pull; each view SHALL subscribe to it (via `currentPal` with a non-null store, and an equivalent subscription for /stats), so a view kept alive in the native stack never relies on its resolved input alone.

#### Scenario: No stale resolved input

- **WHEN** a view is kept alive in the native stack across a write or a pulled sync
- **THEN** its displayed data comes from the shared store, not from the route-resolved input captured at navigation
