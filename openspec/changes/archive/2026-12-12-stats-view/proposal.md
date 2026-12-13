# Proposal

## Why

The app shows the PAL lists but gives no overview of the reading habits: how books split by type (and later by source, bought state, language). A Stats view with donut charts, colored with the same palette as Settings, gives that overview at a glance, for one year or aggregated over all years.

## What Changes

- A new `/stats` screen, reachable from a new navbar entry **between Home and Settings**, with a monochrome donut-like glyph (like the other glyph entries).
- The screen's first line: the same year picker as the `/pal` complete view, right-aligned, plus a **"Toutes" (all)** entry aggregating every `<year>.md` file of the repo; the second line shows the year bounds as in `/pal` (`dd/MM/yyyy`) — in "all" mode, the minimum `startOfYear` and maximum `endOfYear` across all year files.
- The content: one section per chart, separated by horizontal dividers. The first (and only, for now) chart is the **book-type distribution donut**; more charts (source, bought state, language) come later.
- The donut is **80% of the screen width**, with a center hole of about **20% of the screen width**; each slice carries a thin (1 px) border so same-grey slices stay distinguishable. Slice colors come from `config.json`'s `colors.type` (the Settings palette), grey when a type has no color.
- Under the donut, a legend: one line per type — small colored circle, the type name, then `(pct% / count)`, e.g. `⃝ roman (18% / 20)`.

## Capabilities

### New Capabilities

- `stats-view`: the `/stats` screen — navbar entry, year picker with "all" aggregate, year-bounds line, donut chart sections with dividers, donut sizing/borders, legend, and the per-year/all aggregation rules.

### Modified Capabilities

- None for now (`app-architecture` patterns are reused, not changed).

## Impact

- `src/ui/app.ts` (navbar entry), `src/ui/routes.ts` (`/stats` route + resolvers), a new `src/ui/stats/` screen with a pure-view donut component (`app-donut`) — no new native dependency (works in Expo Go), plus a stats use case in `src/domain/workflows/` (e.g. `LoadStats.statsFor(year | 'all')` returning counts per type, reusing `LoadHome`'s year-file listing and `colors()`).
- Tests: Node tests for the aggregation and the slice-angle computation; component render tests; existing suites stay green.
