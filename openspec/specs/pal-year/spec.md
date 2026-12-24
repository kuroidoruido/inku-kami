# pal-year Specification

## Purpose

Describes the `/pal` screen: the full view of one PAL year with its collapsible status sections, the year picker, the per-item menu (positions, transitions, reset, copy, edit), and the "Ajouter un livre" form.

## Requirements

### Requirement: Navigation and year picker

The system SHALL provide a round back button (accessibility label "Retour") to `/home` and a year picker listing the years that have a `<year>.md` file, most recent first; choosing a year SHALL load that year's PAL and re-apply the section-default rules. Internally, the year picker dropdown (backdrop + menu card + year items) SHALL be rendered by the dedicated sub-component `src/ui/pal-year/year-picker-menu.ts` (`<app-year-picker-menu>`, inputs `years`/`currentYear`/`open`, output `yearSelected`), with the same template fragment, CSS and testIDs as before.

#### Scenario: Switch year

- **WHEN** the user picks 2025 in the year picker
- **THEN** the view shows the 2025 PAL with its own bounds line

### Requirement: Year bounds line

The system SHALL show the shown year's bounds above the sections — frontmatter `startOfYear` left-aligned, `endOfYear` right-aligned, formatted `dd/MM/yyyy`, defaulting to `01/01/<year>` and `31/12/<year>` when absent.

#### Scenario: Defaults

- **WHEN** the year file has no frontmatter bounds
- **THEN** the line shows `01/01/2026` on the left and `31/12/2026` on the right

### Requirement: Collapsible sections per status

The system SHALL show one collapsible section per status in the order Finis (READ), Abandonnés (ABANDONED), En cours (READING), À lire (TO READ); en cours and à lire SHALL be open by default, finis and abandonnés collapsed by default — unless both en cours and à lire are empty, in which case all start open; the defaults re-apply on every year change; headers toggle on press and show title, count and ◀/▼ triangle. Internally, each section block (header, items list, `insert-line` testID) SHALL be rendered by the dedicated sub-component `src/ui/pal-year/section-block.ts` (`<app-section-block>`, inputs `section`/`collapsed`/`insertIndex` + per-row wiring, outputs `toggle`/`layout`/`rowLayout`/`actions`), with the same template fragment, CSS and testIDs as before; the screen shell and ALL drag & drop logic SHALL remain in `pal-year.ts`.

#### Scenario: Both active sections empty

- **WHEN** READING and TO READ are both empty for the shown year
- **THEN** Finis and Abandonnés start open

### Requirement: Item dates line

The system SHALL show each item's `started`/`ended` tags as `yyyy-MM-dd -> yyyy-MM-dd` under the meta line, omitting a missing side (`yyyy-MM-dd ->` and `-> yyyy-MM-dd` are valid), and hiding the line when neither date is present.

#### Scenario: Only started

- **WHEN** an item has `[started = 2026-12-03]` and no `ended`
- **THEN** the dates line shows `2026-12-03 ->`

### Requirement: Full per-item menu

The system SHALL open, from each item's ⋮ button (accessibility label "Actions pour {titre}"), a modal menu of groups separated by horizontal traits, containing the reorder actions, the state transitions, the reset actions, the copy action, and an edit entry (details in the scenarios below).

#### Scenario: Menu groups and separators

- **WHEN** the menu opens on a TO READ item not at a section end
- **THEN** it shows "Déplacer vers le haut" / "Déplacer vers le bas", then the "Déplacer vers {état}" transitions, then "Copier dans le presse-papier", then the "Modifier" group — groups separated by single horizontal traits

#### Scenario: Separators never doubled

- **WHEN** the position group is empty (item at both ends) and the reset group does not apply
- **THEN** empty groups vanish with their trait, so no leading, trailing, or doubled separator is rendered

#### Scenario: Reset actions land at the top

- **WHEN** the menu opens on a READ item and the user chooses "Remettre à À lire"
- **THEN** the item lands at the top of "À lire" (likewise "Remettre à En cours" for the top of "En cours")

### Requirement: Edit modal

The system SHALL open a modal with a text field prefilled with the item's raw PAL line (without the dash) and an "Enregistrer" button; saving replaces the line, records `<year> - update <title after edit>`, and reloads the year.

#### Scenario: Save edit

- **WHEN** the user edits the line and taps "Enregistrer"
- **THEN** the year file holds the new line and the year view reloads

### Requirement: Add-book form

The system SHALL provide an "Ajouter un livre" section with one text field (the PAL line without the leading `- `) and two buttons, "Ajouter en haut de la pile" (first item of À lire) and "Ajouter en bas de la pile" (end of the section); the add shows optimistically, then commits and syncs, reloading on completion and reverting with an error line on failure.

#### Scenario: Add at top

- **WHEN** the user submits a line via "Ajouter en haut de la pile"
- **THEN** the new item is the first row of "À lire"

### Requirement: Long-press activates drag mode on a book row in /pal

The system SHALL activate drag mode on a book row of the `/pal` complete view only after a long-press of 500 ms on the row; a shorter touch SHALL keep the row's normal behavior (⋮ menu, press). Drag mode SHALL give the row a lifted visual (elevation/shadow/scale) without changing its stacking order in the view tree.

#### Scenario: Long-press starts the drag

- **WHEN** the user holds a finger on a book row of `/pal` for 500 ms
- **THEN** drag mode activates and the row is visually lifted

#### Scenario: Short touch does not drag

- **WHEN** the user taps a book row of `/pal` for less than 500 ms
- **THEN** no drag starts; the row keeps its normal press/menu behavior

### Requirement: Pan moves the dragged row visually

The system SHALL move the dragged row with the finger (vertical translation) while the pan is active, at the display refresh rate, and SHALL show the other rows of the target area shifting to make room at the hovered position.

#### Scenario: Row follows the finger

- **WHEN** drag mode is active and the user pans down by 120 pt
- **THEN** the dragged row is translated 120 pt down and the rows below shift to make room

### Requirement: Drop reorders within the section or moves across sections

The system SHALL place the dropped book at the hovered index of its own section, or at the hovered index of another **expanded** section when dropped over it, rewriting the PAL year file at that position, showing the change optimistically, and recording the existing commit message (`reorder <title>` within a section, `move <title> to <state>` across sections) via the write scheduler; cross-section drops SHALL apply the date-tag rules (`started`/`ended`) of menu moves.

#### Scenario: Drop within the same section

- **WHEN** the user drops a TO READ book over the 3rd row of "À lire"
- **THEN** the book becomes the 3rd item of "À lire" in the file, shown immediately, with a `reorder <title>` commit line

#### Scenario: Drop into another expanded section

- **WHEN** the user drops a TO READ book over the middle of the "En cours" section
- **THEN** the book is inserted at that index of "READING" with `[started = <today>]` stamped when it has none

### Requirement: Collapsed sections are not drop targets

The system SHALL NOT accept a drop over a collapsed section: the dragged row SHALL snap back to its origin (no file change, no commit), and the section SHALL NOT auto-expand on hover.

#### Scenario: Drop on a collapsed section

- **WHEN** the user drops a book over the collapsed "Finis" header area
- **THEN** the book returns to its original position and nothing is written or committed

### Requirement: Edge auto-scroll while dragging

The system SHALL auto-scroll the `/pal` list while a drag is active when the finger stays within 48 pt of the top or bottom edge of the screen and the list can scroll further in that direction, so the book can be placed further up or down; the auto-scroll SHALL stop when the finger leaves the edge zone or the list reaches its end.

#### Scenario: Auto-scroll down

- **WHEN** a drag is active and the finger rests near the bottom edge with more content below
- **THEN** the list scrolls down continuously until the finger moves away or the end is reached

### Requirement: Insertion indicator while dragging

The system SHALL show a thick horizontal line (4 pt, primary color) at the exact position where the dragged book would land if dropped now — before the hovered row, or after the last row of the hovered section when dropping at its end — updated live as the finger moves, and removed when the drag ends or snaps back.

#### Scenario: Indicator follows the finger

- **WHEN** a drag hovers between the 2nd and 3rd row of "À lire"
- **THEN** a thick line is drawn between those two rows; on drop the book lands there and the line disappears

### Requirement: Drag-and-drop only in the complete view

The system SHALL offer drag-and-drop on book rows of `/pal` only; `/home` rows SHALL keep their ⋮-menu interactions without drag, and the existing ⋮ menus of `/pal` (positions, transitions, reset, copy, edit) SHALL remain available alongside the drag.

#### Scenario: Home has no drag

- **WHEN** the user long-presses a book row on `/home` for 500 ms
- **THEN** no drag mode activates; only the existing ⋮ menu is available

### Requirement: Internal component split (pure refactor)

The `/pal` screen SHALL keep its exact external behavior (all existing requirements above, all testIDs, all existing tests unmodified) while its template is split into `pal-year.ts` (screen shell, topbar, year bounds, scroll orchestration, drag & drop) plus `year-picker-menu.ts` and `section-block.ts`; the sub-components SHALL communicate with the parent only through `input()`/`output()`/`model()` signals.

#### Scenario: Unmodified tests stay green

- **WHEN** `npm test` runs against the split components
- **THEN** every pre-existing `/pal` test passes unmodified, and `npm run typecheck` and `npm run lint` are clean
