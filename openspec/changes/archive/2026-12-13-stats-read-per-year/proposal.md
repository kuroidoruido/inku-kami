# Proposal

## Why

In "Toutes" mode, /stats aggregates every year file but shows nothing about how the reading is spread over the years. A per-year bar chart — finished (READ) vs abandoned (ABANDONED) books — lets the user see at a glance which years they read most.

## What Changes

- A new chart section **"Lus par an"** on /stats, shown **ONLY in "Toutes" mode** (scope `'all'`), placed as the LAST chart section, right after "Langue".
- It is a **bar chart, not a donut**: for each year that has a `<year>.md` file, TWO bars side by side — finished books (READ) in blue, abandoned books (ABANDONED) in red. The two bars of one year are tight together; a wider gap separates one year's pair from the next so the groupings are visible. The year label sits once, centered under its pair.
- **Colors**: the blue at the bottom-left of the Settings color picker (`COLOR_PALETTE[6]` = `#4363d8`) for finished, the red at the first position of the first row (`COLOR_PALETTE[0]` = `#e6194b`) for abandoned — referenced from `COLOR_PALETTE` so they follow the palette if it changes.
- **Value labels**: the count sits JUST ABOVE its own bar (each bar is a bottom-aligned column, so the label floats at the bar's top), rotated -90° (`transform: [{ rotate: '-90deg' }]`) on a single line (`numberOfLines = 1`) inside a 40 px wide zone — so multi-digit counts neither wrap into stacked digits nor get ellipsized; the bars themselves can stay narrow (~12–14 px).
- **Legend** under the chart: one line associating each color with its meaning ("livres finis" blue / "livres abandonnés" rouge).
- **Horizontal scroll**: the chart lives in a horizontal `scroll-view`; each year pair has a fixed minimum width, so with many years the chart scrolls instead of being squeezed.
- `LoadStats.statsFor` gains `perYear: { year, read, abandoned }[]` in `StatsData`, populated only for scope `'all'` (empty for a single year), ascending by year, one entry per year file (a year with zero terminated books still gets its pair, with empty bars).
- Scope per bar: terminated books of that year file only. Instant refresh comes free from `reactive-refresh` (stats recompute on store reload).

## Capabilities

### Modified Capabilities

- `stats-view`: one new all-mode-only bar-chart section "Lus par an" (delta in `specs/stats-view/spec.md`).

## Impact

- `src/domain/workflows/load-stats.ts` (+ tests): `perYear` in `StatsData` for all-mode.
- `src/ui/stats/stats.ts` (+ new bar-chart component or inline) + `stats.test.ts`: the new section rendered only in all-mode, bars, rotated labels, legend, horizontal scroll.
- No new dependency; plain `<view>` flexbox bars (no SVG needed).
