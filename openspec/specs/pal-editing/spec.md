# pal-editing Specification

## Purpose

Describes the user-visible PAL editing operations — add, move, reorder, edit, and copy of a book item — and their effect on the PAL year file, including the optimistic local update and the commit/sync that follows.

## Requirements

### Requirement: Add a book to the TO READ pile

The system SHALL add a new item from a raw PAL line (without the leading `- `, which is added when writing) either at the top or at the bottom of the `TO READ` section, creating the section at the end of the year file when absent.

#### Scenario: Add at the bottom

- **WHEN** the user submits `Titre ((roman)) [auteur = X]` via "Ajouter en bas de la pile"
- **THEN** the line `- Titre ((roman)) [auteur = X]` is appended at the end of `## TO READ` (created at the end of the file if absent)

### Requirement: Move an item to another status

The system SHALL move an item to the end of the target section when a state transition is chosen, creating the target section at the end of the file when absent, applying the date-tag rules of the PAL format.

#### Scenario: Move TO READ to READING

- **WHEN** the user chooses "Déplacer vers en cours" on a TO READ item
- **THEN** the item's line moves to the end of `## READING` with `[started = <today>]` appended when it has none

### Requirement: Reorder within a section

The system SHALL move an item to the top or the bottom of its current section via "Déplacer vers le haut" / "Déplacer vers le bas", each offered only when the item is not already at that end.

#### Scenario: Move to top hidden at top

- **WHEN** the item is already the first of its section
- **THEN** "Déplacer vers le haut" is not offered

### Requirement: Reset from terminal states

The system SHALL offer, on `READ` and `ABANDONED` items only, "Remettre à En cours" (to the top of `READING`) and "Remettre à À lire" (to the top of `TO READ`).

#### Scenario: Reset to TO READ

- **WHEN** the user chooses "Remettre à À lire" on a READ item
- **THEN** the item's line is placed at the top of `## TO READ`

### Requirement: Edit an item's raw line

The system SHALL let the user edit the item's raw PAL line (without the leading dash) in a modal prefilled with the current line, and on save SHALL replace that line in the year file, recording the pending change `<year> - update <title>` with the title AFTER the edit.

#### Scenario: Edit and save

- **WHEN** the user saves a modified line for an item previously titled `Old`
- **THEN** the old line is replaced by the new one in the file and the pending commit line is `<year> - update New`

### Requirement: Copy an item's raw line

The system SHALL copy the item's raw PAL line (without the leading `- `) to the clipboard, without any commit, ready to be pasted into the add-book field.

#### Scenario: Copy

- **WHEN** the user chooses "Copier dans le presse-papier"
- **THEN** the clipboard holds the item's line without the leading dash and no commit is recorded

### Requirement: Optimistic local update

The system SHALL apply every write action to the shown PAL immediately (local optimistic update), then run the commit → pull --rebase → push behind; on failure it SHALL reload the real PAL (reverting the optimistic change) and show an error line.

#### Scenario: Failure reverts the optimistic move

- **WHEN** a move's sync fails
- **THEN** the shown PAL is reloaded from the file and an error line is displayed

### Requirement: PAL file write failures are soft

The system SHALL treat a missing PAL file or an I/O failure on write as a soft failure (reported, never a crash), and the app SHALL tolerate files moved or deleted externally.

#### Scenario: File deleted externally

- **WHEN** the current year file is absent from the repo
- **THEN** the corresponding sections are simply not shown

### Requirement: Move an item to an arbitrary index

The system SHALL move an item's line to an arbitrary index within its own section, or to an arbitrary index of another section, creating the target section at the end of the file when absent, when a drag-and-drop drop targets that position — applying the same date-tag rules as menu moves (TO `READING` appends `[started = <today>]` when absent, `READING → READ` sets `[ended = <today>]`, `ABANDONED` removes `ended`).

#### Scenario: Insert at index within a section

- **WHEN** a TO READ item is dropped at index 2 of "À lire"
- **THEN** its line is placed as the 3rd item of `## TO READ` in the year file

#### Scenario: Insert at index in another section

- **WHEN** a TO READ item is dropped at the top of the "READING" section
- **THEN** its line becomes the first item of `## READING`, with `[started = <today>]` appended when it has none

#### Scenario: Drop position preserved on failure

- **WHEN** a drag-and-drop move fails (I/O or sync failure)
- **THEN** the shown PAL is reloaded from the file (the optimistic move is reverted) and an error line is shown, exactly as for menu moves
