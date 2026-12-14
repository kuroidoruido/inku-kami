# Spec Delta

## Purpose

Add a "Par mois" bar-chart section to the YEAR views of /stats (never in "Toutes"), showing per month of the year's [startOfYear, endOfYear] range the finished (READ) and abandoned (ABANDONED) counts, on the same bar model as "Lus par an".

## ADDED Requirements

### Requirement: "Par mois" bar-chart section on year views only

The system SHALL show, as the LAST chart section of `/stats` and ONLY when the scope is a single year (NOT in "Toutes" mode), a section titled "Par mois": a bar chart with, for each calendar month of the shown range, TWO vertical bars side by side — finished books (READ) in blue, abandoned books (ABANDONED) in red — tight together, with a wider gap between months. In "Toutes" mode the section SHALL NOT be rendered.

#### Scenario: Year view shows the section

- **WHEN** the scope is 2025
- **THEN** the last section, titled "Par mois", shows one bar pair per month of 2025's range

#### Scenario: "Toutes" hides the section

- **WHEN** the scope is "Toutes"
- **THEN** no "Par mois" section is rendered (the "Lus par an" section is shown instead)

### Requirement: Months of the shown range and their labels

The system SHALL use every calendar month from `month(startOfYear)` to `month(endOfYear)` INCLUSIVE — 12 when nothing is declared (defaults 01/01..31/12), fewer for a shorter declared range (startOfYear 2025-07-01 + endOfYear 2025-12-31 → 6 months: Jul..Dec), more when the range spans a year boundary (startOfYear 2025-02-15 + endOfYear 2026-02-14 → 13 months: Feb 2025..Feb 2026). Every month of the range SHALL have a group, even on an unfinished year. The label under each month's pair SHALL be the FRENCH INITIAL of the month name: J F M A M J J A S O N D.

#### Scenario: 13-month range

- **WHEN** startOfYear is 2025-02-15 and endOfYear is 2026-02-14
- **THEN** the chart shows 13 month groups labeled F M A M J J A S O N D J F

### Requirement: Zero bars are hidden in "Par mois"

The system SHALL hide a bar whose count is 0 — no bar AND no count number — while keeping the month initial label visible.

#### Scenario: Empty month

- **WHEN** a month of the range has 0 finished and 2 abandoned books
- **THEN** only the red bar with its count "2" is shown for that month; no blue bar, no blue count, and the month initial stays under the pair

### Requirement: Bar colors, rotated counts, legend and horizontal scroll of "Par mois"

The "Par mois" chart SHALL use the same rendering as "Lus par an": finished bar in `COLOR_PALETTE[6]` (#4363d8), abandoned bar in `COLOR_PALETTE[0]` (#e6194b); the count above each bar rotated -90° on a single line (`numberOfLines = 1`, 40 px zone, no ellipsis), floating just above its own bar; the legend under the chart (blue dot "livres finis" / red dot "livres abandonnés"); the chart in a horizontal scroll view with a fixed width per month group.

#### Scenario: Same look as "Lus par an"

- **WHEN** a month has 5 finished and 1 abandoned
- **THEN** the pair shows a tall blue bar labeled "5" and a short red bar labeled "1" (rotated -90°), like the year chart

### Requirement: Per-month data and bucketing rule

`LoadStats.statsFor(<year>)` SHALL return `perMonth: { year, month, label, read, abandoned }[]` in `StatsData` — every calendar month of `[startOfYear, endOfYear]` ascending, `label` being the French initial. A terminated book's date SHALL be `ended ?? started`; a book with NEITHER tag, or whose date falls OUTSIDE `[startOfYear, endOfYear]`, SHALL be EXCLUDED from `perMonth` (it still counts in the totals and donuts). For scope "Toutes", `perMonth` SHALL be empty.

#### Scenario: Bucketing

- **WHEN** in 2025 a READ book has `ended = 2025-08-14` and an ABANDONED book has `started = 2025-08-20`, and another READ book has no date
- **THEN** August 2025 shows read 1 / abandoned 1, and the undated book appears in NO month

#### Scenario: Out-of-range date excluded

- **WHEN** a READ book of 2025.md has `ended = 2026-01-05` (outside 2025's range)
- **THEN** it appears in no month of 2025's "Par mois" chart

#### Scenario: READ without ended falls back to started

- **WHEN** a READ book of 2025.md has `started = 2025-04-10` and NO `ended` tag
- **THEN** it is bucketed in April 2025's `read` count (fallback `ended ?? started`)

#### Scenario: ABANDONED with an ended tag uses that ended

- **WHEN** an ABANDONED book of 2025.md still carries `ended = 2025-11-03` (and also `started = 2025-10-01`)
- **THEN** it is bucketed in November 2025's `abandoned` count (the uniform rule `ended ?? started` applies to every status, so the `ended` wins over `started`)

#### Scenario: Range bounds are inclusive, bucketing by YYYY-MM prefix

- **WHEN** 2025 declares `startOfYear = 2025-07-01` and `endOfYear = 2025-12-31`, and a READ book has `ended = 2025-07-01` and another `ended = 2025-12-31`
- **THEN** both are bucketed (July and December respectively — both ends inclusive; the month comes from the `YYYY-MM` prefix of the date, whatever the day)

#### Scenario: Invalid range (start after end) yields no months

- **WHEN** a year file declares `startOfYear = 2025-12-31` and `endOfYear = 2025-01-01`
- **THEN** `perMonth` is empty and the "Par mois" chart shows no month group
