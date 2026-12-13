# Proposal

## Why

The `/stats` screen opens with the book-type donut, but gives no absolute figures: how many books were finished and how many abandoned in the shown scope (year or "Toutes"). A first section with just the two counts — no chart — gives those numbers at a glance, above the donut.

## What Changes

- The `/stats` screen gains a FIRST section, above the type donut (separated by the shared divider like every other section): two side-by-side halves separated by a thin vertical bar — left "livres finis" (READ count), right "livres abandonnés" (ABANDONED count) of the shown scope.
- Above each number, the label "livres finis" / "livres abandonnés" in the plain small style of the authors line on the /pal complete view (13 px, muted). The numbers themselves are large (~40 px) so they fill the section; the finished count is BOLD, the abandoned count is not.
- No chart in this section — just the two numbers and the vertical bar.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `stats-view`: `/stats` gains the counts section as its first section; `LoadStats.statsFor` exposes `readCount` and `abandonedCount` alongside the existing per-type counts.

## Impact

- `src/domain/workflows/load-stats.ts`: `StatsData` gains `readCount`/`abandonedCount` (aggregated over the scope as the type counts are); Node tests updated.
- `src/ui/stats/stats.ts`: new first section (two `flex: 1` halves + 1–2 px vertical bar, labels 13 px muted, big numbers, bold finished count), divider above and below.
- Component tests for the section's layout, labels, bold/normal weights and all-mode aggregation; existing suites stay green.
