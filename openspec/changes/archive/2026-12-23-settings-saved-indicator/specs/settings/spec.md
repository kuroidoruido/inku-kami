# Spec Delta

## Purpose

Place the save confirmation ("Enregistré.") directly under the sticky "Enregistrer" button,
like the sync feedback sits under the "Sync" button, instead of at the very bottom of the
settings scroll view.

## MODIFIED Requirements

### Requirement: Sticky save button

The system SHALL show one sticky "Enregistrer" button at the top saving all settings groups at
once. The green "Enregistré." confirmation SHALL appear directly under that button (in the
sticky header), not at the bottom of the scroll view — mirroring the sync feedback rendered under
the "Sync" button.

#### Scenario: Save persists everything

- **WHEN** the user edits the display name and a color, then taps "Enregistrer"
- **THEN** both config.json changes are written and committed via the pending-messages flow

#### Scenario: Confirmation under the save button

- **WHEN** the user taps "Enregistrer" and the save succeeds
- **THEN** the "Enregistré." confirmation is displayed immediately below the "Enregistrer"
  button (testID `saved`), visible without scrolling
