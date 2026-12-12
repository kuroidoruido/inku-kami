# Spec Delta

## Purpose

Describes the `/pal` screen: the full view of one PAL year with its collapsible status sections, the year picker, the per-item menu (positions, transitions, reset, copy, edit), and the "Ajouter un livre" form.

## ADDED Requirements

### Requirement: Navigation and year picker

The system SHALL provide a round back button (accessibility label "Retour") to `/home` and a year picker listing the years that have a `<year>.md` file, most recent first; choosing a year SHALL load that year's PAL and re-apply the section-default rules.

#### Scenario: Switch year

- **WHEN** the user picks 2025 in the year picker
- **THEN** the view shows the 2025 PAL with its own bounds line

### Requirement: Year bounds line

The system SHALL show the shown year's bounds above the sections — frontmatter `startOfYear` left-aligned, `endOfYear` right-aligned, formatted `dd/MM/yyyy`, defaulting to `01/01/<year>` and `31/12/<year>` when absent.

#### Scenario: Defaults

- **WHEN** the year file has no frontmatter bounds
- **THEN** the line shows `01/01/2026` on the left and `31/12/2026` on the right

### Requirement: Collapsible sections per status

The system SHALL show one collapsible section per status in the order Finis (READ), Abandonnés (ABANDONED), En cours (READING), À lire (TO READ); en cours and à lire SHALL be open by default, finis and abandonnés collapsed by default — unless both en cours and à lire are empty, in which case all start open; the defaults re-apply on every year change; headers toggle on press and show title, count and ◀/▼ triangle.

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
