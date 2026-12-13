# Proposal

## Why

On a single-year /stats view, the user sees the year's totals and the type/source/bought-state/language distributions, but nothing about WHEN in the year the books were finished or abandoned. A per-month bar chart (same model as "Lus par an") fills that gap — and only makes sense on a year view, since "Toutes" already aggregates per year.

## What Changes

- A new chart section **"Par mois"** on /stats, shown ONLY on YEAR views (scope is a year number — NOT in "Toutes"), as the LAST section (after "Langue"; "Lus par an" only exists in "Toutes", so the two never co-occur).
- Same bar model as "Lus par an": per month, TWO tight bars — finished (READ) in blue `#4363d8` (`COLOR_PALETTE[6]`), abandoned (ABANDONED) in red `#e6194b` (`COLOR_PALETTE[0]`) — with the count above each bar rotated -90° on a single line, the shared color legend under the chart, and a horizontal scroll view with a fixed width per month group.
- **Months**: the calendar months from `month(startOfYear)` to `month(endOfYear)` INCLUSIVE — 12 by default, fewer when the declared range is shorter (2025-07-01..2025-12-31 → 6), more when it spans over a year boundary (2025-02-15..2026-02-14 → 13). Every month of the range gets a group, even an unfinished year. Label under each pair: the FRENCH INITIAL of the month name (J F M A M J J A S O N D).
- **Zero bars are hidden**: a month with 0 finished shows no blue bar and no blue count (same for abandoned); the month initial stays visible.
- **Bucketing rule**: a terminated book's date is `ended ?? started` (ISO `YYYY-MM-DD`); a book with NEITHER tag, or whose date falls OUTSIDE `[startOfYear, endOfYear]`, is EXCLUDED from the monthly chart (it still counts in the totals and donuts). READ books bucket by `ended`, ABANDONED by `started` (their `ended` is removed on abandon).
- `LoadStats.statsFor(<year>)` gains `perMonth: { year, month, label, read, abandoned }[]` in `StatsData` (every month of the range, ascending; EMPTY in all-mode, where `perYear` lives instead).
- Instant refresh comes free from `reactive-refresh`.

## Capabilities

### Modified Capabilities

- `stats-view`: one new year-only bar-chart section "Par mois" (delta in `specs/stats-view/spec.md`).

## Impact

- `src/domain/workflows/load-stats.ts` (+ tests): `monthsBetween(start, end)` pure helper, `perMonth` in `StatsData` for single-year scopes, bucketing `ended ?? started` with range check.
- `src/ui/stats/bar-chart.component.ts`: generalized to generic groups `{ key, label, read, abandoned }` + a `hideZero` input (the "Lus par an" usage passes `hideZero: false`); `src/ui/stats/stats.ts` renders the "Par mois" section when `scope !== 'all'`; `stats.test.ts` updated + new tests.
- No new dependency.
