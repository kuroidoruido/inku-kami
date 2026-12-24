# Design

## Context

`pal-year.ts` (637 lines) mixes four concerns: the screen shell + topbar + year bounds, the year
picker modal, the per-section blocks (header + item rows + drag wiring + insert line), and the
shared modals/forms (item menu, edit modal, add form). Only the first and the drag & drop logic
must stay in `pal-year.ts`; the two template fragments below are self-contained and move out.

## Decisions

- **`year-picker-menu.ts` — `<app-year-picker-menu>`**: owns the `<modal>` fragment verbatim
  (backdrop pressable with `VisualEffect`, `.menu-card` with the year items). Inputs: `years:
  number[]` (required), `currentYear: string` (required, for the `selected` accessibility state
  and compared as `'' + y`, exactly as before), and `open = model(false)` so the parent keeps its
  `menuOpen` signal with `[(open)]="menuOpen"`. Output: `yearSelected: number` — the parent's
  existing `selectYear()` handler still closes the menu and loads the year. CSS: the
  `.menu-card`/`.menu-title`/`.menu-item`/`.menu-item-label` rules move verbatim into the
  component's `styles`; the backdrop stays in `styleUrls: ['../styles/backdrop.css']`.
- **`section-block.ts` — `<app-section-block>`**: renders one `<view class="section-block">` with
  the header pressable, the items (`@for` over `section().items` with the same `track`), the
  `insert-line` views, and the `<app-pal-item-row>` rows. Inputs: `section: PalSection` (the
  interface moves here and is exported), `collapsed: boolean`, `insertIndex: number | null` (the
  hovered drop index inside THIS section, computed by the parent from its `hover` signal —
  `null` when the hover is on another section or none, which reproduces exactly the old
  `insertLineBefore`/`insertLineAtEnd` conditions), plus function inputs carrying the parent's
  per-row wiring: `rowDragFor`, `rowShift`, `meta`, `barColor`, `dates`. Outputs: `toggle`
  (header press), `layout` (the section-block `(layout)`), `rowLayout` (`{ item, event }` per row),
  `actions` (the row's ⋮). CSS: `.insert-line` moves verbatim into `styles`;
  `styleUrls: ['../styles/pal-sections.css']` keeps the header/count/triangle styles.
- **`pal-year.ts`**: keeps the shell, bounds, scroll orchestration, and all drag & drop logic
  (`rowDrags` map, geometry maps, `onDragStart/Move/End`, auto-scroll, `rowShift`). The methods
  passed as function inputs (`rowDragFor`, `rowShift`, `meta`, `barColor`, `dates`) become
  arrow-function fields so they can be bound as values (`[meta]="meta"`) without losing `this`.
  `styleUrls` is dropped (neither `pal-sections.css` nor `backdrop.css` matches any remaining
  element of its template); `Modal`/`VisualEffect`/`WorkletStyle`/`PalItemRowComponent` leave its
  `imports`.
- **Signals only**: `input()`/`output()`/`model()`, no lifecycle hooks, no content projection —
  matching the existing house style (`pal-edit-modal.ts`, `pal-item-row.ts`).

## Rejected alternatives

- Content projection (`ng-content`) for the rows: not used anywhere in this codebase, and the
  per-row `[gesture]`/`[workletStyle]`/`[style]` bindings must come from the parent anyway.
- Precomputing a per-row view-model array in a `computed()`: `rowDragFor` creates gesture/worklet
  objects as a side effect (cached in a `Map`), which does not belong inside a `computed`.

## Risks / invariants

- testIDs (`pal-row`, `insert-line`, `pal-section-divider`, `move-error`) and all accessibility
  labels/states are unchanged — `pal-year.test.ts` runs unmodified.
- The tests drive `onScroll`/`onSectionLayout`/`onRowLayout` on `PalYearComponent` directly, so
  those methods keep their names and signatures on `pal-year.ts`.
- The extra component host view around each section block is a pass-through flex item with no
  styles, exactly like the plain `<view class="section-block">` it replaces.
