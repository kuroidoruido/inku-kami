# Design

## Data: per-month counts, year-mode only

```
StatsData
├── perYear:  YearCount[]   (existing — all-mode only)
└── perMonth: MonthCount[]  (new — year-mode only; empty in all-mode)

MonthCount = { year: number; month: number /* 1-12 */; label: string /* fr initial */; read: number; abandoned: number }
```

- `monthsBetween(startISO, endISO)`: pure helper returning every calendar month from `month(start)` to `month(end)` inclusive → 12 for a full default year, 6 for 2025-07..2025-12, 13 for 2025-02..2026-02.
- Bucketing (in `LoadStats.statsFor(<year>)`, terminated books only): date = `item.ended ?? item.started`; no date → excluded; date outside `[startOfYear, endOfYear]` (lexicographic ISO compare, both ends inclusive) → excluded; else bucket into its `YYYY-MM` — READ into `read`, ABANDONED into `abandoned`. Every month of the range appears in `perMonth` (ascending), even with 0/0.
- French month initials: `['J','F','M','A','M','J','J','A','S','O','N','D'][month-1]`.

## UI: generalize the existing bar chart

`BarChartComponent` (built for "Lus par an") becomes generic:

```
input groups:  { key: string; label: string; read: number; abandoned: number }[]
input hideZero: boolean   (false for "Lus par an", true for "Par mois")
```

- "Lus par an" (all-mode): `groups = perYear.map(y => ({ key: String(y.year), label: String(y.year), ... }))`, `hideZero: false` — behavior unchanged.
- "Par mois" (year-mode): `groups = perMonth.map(m => ({ key: `${m.year}-${m.month}`, label: m.label, ... }))`, `hideZero: true` — a 0 bar renders neither bar nor count; the month initial label stays.
- Rendering otherwise identical: horizontal scroll-view, fixed width per group (48 px), two tight bottom-aligned bar columns, count rotated `-90deg` / `numberOfLines=1` in a 40 px zone just above its bar, bars 14 px, a one-bar-width (14 px) gap between groups (clear groupings; same for "Lus par an"), shared legend (blue "livres finis" / red "livres abandonnés") under the chart. Group width = `max(2 × 14 px, widest label + 8 px margin)` (label ≈ 8 px/char at 13 px): month initials keep the 28 px base, a 4-digit year widens the group to ~40 px so the label shows fully.
- `stats.ts`: the "Par mois" section (testID `stats-per-month-section`, title "Par mois") renders as the LAST section when `current()?.scope !== 'all'`; the "Lus par an" section keeps rendering when `scope === 'all'` — they never co-occur.

## Refresh

`stats.ts` recomputes `statsFor(scope)` on every `PalDataStore` reload (reactive-refresh) — `perMonth` refreshes with the rest.

## Alternatives considered

- Bucketing ABANDONED by `started` only / READ by `ended` only: rejected — a uniform `ended ?? started` is simpler and matches the format doc (abandoned books have no `ended`).
- Counting out-of-range or undated books into the nearest month: rejected — silently misplacing books is worse than excluding them; they still count in totals/donuts.
- A separate month-chart component duplicating the template: rejected — generalizing `BarChartComponent` with `groups` + `hideZero` keeps one rendering path.
- Full month names under the bars: rejected by the user — initials only (J F M A M J J A S O N D).
