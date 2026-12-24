# Spec Delta

## Purpose

Record the internal component split of the `/pal` screen (`pal-year.ts`, 637 lines) into focused
sub-components. This is a pure refactor: the external behavior of `/pal` — every testID,
accessibility label/state, rendered fragment and CSS rule — is unchanged, and all existing
requirements of `openspec/specs/pal-year/spec.md` apply verbatim. `pal-year.test.ts` runs
unmodified.

## MODIFIED Requirements

### Requirement: Navigation and year picker

The system SHALL provide a round back button (accessibility label "Retour") to `/home` and a year picker listing the years that have a `<year>.md` file, most recent first; choosing a year SHALL load that year's PAL and re-apply the section-default rules. Internally, the year picker dropdown (backdrop + menu card + year items) SHALL be rendered by the dedicated sub-component `src/ui/pal-year/year-picker-menu.ts` (`<app-year-picker-menu>`, inputs `years`/`currentYear`/`open`, output `yearSelected`), with the same template fragment, CSS and testIDs as before.

#### Scenario: Switch year

- **WHEN** the user picks 2025 in the year picker
- **THEN** the view shows the 2025 PAL with its own bounds line

### Requirement: Collapsible sections per status

The system SHALL show one collapsible section per status in the order Finis (READ), Abandonnés (ABANDONED), En cours (READING), À lire (TO READ); en cours and à lire SHALL be open by default, finis and abandonnés collapsed by default — unless both en cours and à lire are empty, in which case all start open; the defaults re-apply on every year change; headers toggle on press and show title, count and ◀/▼ triangle. Internally, each section block (header, items list, `insert-line` testID) SHALL be rendered by the dedicated sub-component `src/ui/pal-year/section-block.ts` (`<app-section-block>`, inputs `section`/`collapsed`/`insertIndex` + per-row wiring, outputs `toggle`/`layout`/`rowLayout`/`actions`), with the same template fragment, CSS and testIDs as before; the screen shell and ALL drag & drop logic SHALL remain in `pal-year.ts`.

#### Scenario: Both active sections empty

- **WHEN** READING and TO READ are both empty for the shown year
- **THEN** Finis and Abandonnés start open

### Requirement: Internal component split (pure refactor)

The `/pal` screen SHALL keep its exact external behavior (all existing requirements above, all testIDs, all existing tests unmodified) while its template is split into `pal-year.ts` (screen shell, topbar, year bounds, scroll orchestration, drag & drop) plus `year-picker-menu.ts` and `section-block.ts`; the sub-components SHALL communicate with the parent only through `input()`/`output()`/`model()` signals.

#### Scenario: Unmodified tests stay green

- **WHEN** `npm test` runs against the split components
- **THEN** every pre-existing `/pal` test passes unmodified, and `npm run typecheck` and `npm run lint` are clean
