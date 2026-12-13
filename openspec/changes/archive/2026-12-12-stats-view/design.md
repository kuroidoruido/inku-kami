# Design

## Context

`/pal` already has the year picker dropdown and the bounds line to mirror; `LoadHome` lists the year files, reads one year (`palFor`) and all values of a field across years (`palValues`), and reads `colors` from `config.json`. The navbar takes `NavItem`s with a text `glyph` for monochrome icons. No chart library exists in the stack (and none native is available in Expo Go), so the donut is drawn with plain views. See proposal.md — Why.

## Goals / Non-Goals

- **Goals**: `/stats` screen with navbar entry between Home and Settings (glyph at the same visual size as Settings'), year picker + "Toutes", bounds line (min start / max end in all-mode), one book-type donut section (80% width, ~20% hole, slices filling the whole ring, 1 px slice borders, Settings colors, legend under the chart with `(pct% / count livres)`). The stats scope is the TERMINATED books only: READ + ABANDONED.
- **Non-Goals**: charts for source/bought-state/language (later); any new native dependency; editing the palette.

## Decisions

- **Scope — terminated books only.** `LoadStats.statsFor` counts only items whose status is READ or ABANDONED; READING and TO_READ are excluded from counts, percentages and total. (`itemsOf` from pal.ts filters by status.)
- **Donut rendering — pure views, no native dep, full ring.** Each slice is rendered as ONE OR MORE absolutely positioned border-segment views of the donut's full size, `borderRadius` = half size, `borderWidth` = ring thickness, transparent border except the top side colored with the slice color, rotated by the segment's start angle. A single border-segment covers at most ~90°, so a slice of angle θ is split into `ceil(θ / 90°)` segments (the pure helper `donutSegments` flattens the slices into renderable segments): together the segments tile the whole 360° ring with no gap. A center disc in the background color punches the hole. The 1 px slice border is a second, thinner ring: a slightly larger segment view behind in a darker shade of the slice color. All style objects are computed by pure functions (`donutSlices` → per-slice angles, `donutSegments` → renderable ≤90° segments) — testable in Node. _Alternative considered_: react-native-svg / skia — rejected: native modules absent from Expo Go, and the app is tested there.
- **Sizing**: outer diameter = 80% of `Screen.window().width`; hole = 20% of screen width (center disc diameter); ring thickness = (80% − 20%) / 2 of width.
- **Navbar glyph size & alignment**: `NavItem` gains an optional `glyphSize` (default 22px). The Stats entry uses `◔` at 28px so it matches the visual size of the Settings `⚙` glyph, whose font metrics are smaller. The `.glyph` class gets a FIXED `line-height` (28px) so every glyph box has the same height whatever its font-size — the icons and labels stay aligned in the bar.
- **Data**: `LoadStats` in `src/domain/workflows/` with `statsFor(year: number | 'all')`: lists `<root>/<year>.md` files via the GitPort (as `LoadHome.years`/`listYearFiles`), parses each with `parsePal`, counts per `type` only the items with status READ or ABANDONED (items without type grouped as `"(sans type)"` grey slice); in 'all' mode sums over every year file. Bounds: per file `startOfYear`/`endOfYear`; all-mode = min start / max end where each file without a declared bound counts as `<its-year>-01-01` / `<its-year>-12-31` (per-file defaults applied BEFORE the min/max). Colors from `LoadHome.colors()` (`colors.type`).
- **Screen structure** mirrors `/pal`: top line right-aligned year dropdown (same modal menu card) with an extra "Toutes" item; bounds line; then sections with the shared `<app-divider>`; first section = donut + legend rows (colored dot via a small round view, name, `(pct% / count livres)` — "livre" singular when count is 1).
- **Navbar**: `NAV_ITEMS` gains `{ path: '/stats', title: 'Stats', glyph: '◔', glyphSize: 28 }` between Home and Réglages.
- **Route**: `/stats` with resolvers for years + stats of the current year (default selection), like `/pal`'s `palResolver`/`palYearsResolver`.

## Risks / Trade-offs

- [Risk] Border-segment donuts look slightly jagged at the slice joints on some densities. → Mitigation: 1 px border + overlap of 1° per segment; acceptable for an overview chart.
- [Risk] Many types → legend long. → Mitigation: scroll view content (as /pal); fine for now.

## Migration Plan

None — additive screen; no data or format changes.

## Open Questions

- None — the open items from exploration were answered (type-only for now, min/max bounds in all-mode, 80%/20% sizing, legend under the chart, terminated-only scope, full-ring slices, glyph size).
