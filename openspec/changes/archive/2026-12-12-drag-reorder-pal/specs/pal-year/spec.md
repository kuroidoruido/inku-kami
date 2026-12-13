# Spec Delta

## ADDED Requirements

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
