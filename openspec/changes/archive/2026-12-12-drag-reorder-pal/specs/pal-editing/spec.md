# Spec Delta

## ADDED Requirements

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
