# Spec Delta

## Purpose

Keep the last block of the `/debug` view (the raw config.json) fully visible above the fixed navigation bar.

## MODIFIED Requirements

### Requirement: /debug scroll content ends with the shared bottom padding

The system SHALL give the `/debug` scroll view the shared end-of-scroll bottom padding (`SCROLL_END_PADDING`, 76 pt, from `src/ui/layout.ts`) via `[contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }"`, as the other scrollable screens do, so the last line of the config section is never hidden under the navigation bar.

#### Scenario: Long config.json is fully scrollable above the bar

- **WHEN** the config section's raw config.json is taller than the visible area on `/debug`
- **THEN** scrolling to the end shows the last line of the file above the navigation bar, with the 76 pt gap
