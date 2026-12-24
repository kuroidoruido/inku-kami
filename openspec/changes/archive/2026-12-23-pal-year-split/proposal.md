# Proposal

## Why

`src/ui/pal-year/pal-year.ts` has grown to 637 lines: the screen shell, the year picker modal,
the collapsible section blocks with their drag-and-drop row wiring, the add form, the item menu
and the edit modal all live in one component. Splitting the two self-contained template
fragments — the year picker dropdown and one section block — into focused sub-components makes
the screen readable without touching any behavior.

## What Changes

- **NEW** `src/ui/pal-year/year-picker-menu.ts` (`<app-year-picker-menu>`): the year picker
  dropdown — the backdrop + `.menu-card` modal listing the years. Inputs: `years` (the years
  with a `<year>.md` file), `currentYear`, and the two-way `open` model. Output: `yearSelected`.
  The template fragment and the `.menu-card`/`.menu-title`/`.menu-item`/`.menu-item-label` CSS
  move verbatim; the backdrop still comes from `styles/backdrop.css`.
- **NEW** `src/ui/pal-year/section-block.ts` (`<app-section-block>`): one collapsible section
  block — `.section-header` (title, count, ◀/▼ triangle), the items list via
  `<app-pal-item-row>`, and the `insert-line` testID. Inputs: `section` (the `PalSection` data,
  exported from this file), `collapsed`, the hovered `insertIndex`, and the parent-provided
  per-row wiring (`rowDragFor`, `rowShift`, `meta`, `barColor`, `dates` function inputs).
  Outputs: `toggle`, `layout`, `rowLayout`, `actions`. The `.insert-line` CSS moves verbatim;
  the header/count/triangle styles keep coming from the shared `styles/pal-sections.css`.
- `src/ui/pal-year/pal-year.ts`: keeps the screen shell (safe-area-view, topbar with back button
  - year label + move error), the year bounds line, the scroll-view orchestration, and ALL the
    drag & drop logic (the `pal-drag.ts` helpers, geometry, auto-scroll, drop index). It renders
    `<app-section-block>` per section and `<app-year-picker-menu>` for the dropdown.

## Semantics

Pure refactor, zero behavior change: every testID (`pal-row`, `insert-line`,
`pal-section-divider`, `move-error`, …), accessibility label and state, CSS rule and template
fragment is preserved; communication between the components goes through `input()`/`output()`
signals. All existing tests run unmodified.

## Capabilities

### Modified Capabilities

- `pal-year`: internal component split only — every existing requirement (year picker, bounds,
  collapsible sections, drag & drop, menus, forms) is unchanged; see the delta in
  `specs/pal-year/spec.md`.

## Impact

- `src/ui/pal-year/pal-year.ts` (slimmed), plus the two new files above.
  `npm test` (unmodified tests), `npm run typecheck`, `npm run lint` stay green.
