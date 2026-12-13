# Spec Delta

## Purpose

Add a "Lus par an" bar-chart section to /stats, visible only in "Toutes" mode, showing per year the finished (READ) and abandoned (ABANDONED) book counts as two bars per year.

## ADDED Requirements

### Requirement: "Lus par an" bar-chart section in all-mode only

The system SHALL show, as the LAST chart section of `/stats` (right after "Langue") and ONLY when the scope is "Toutes" (`scope === 'all'`), a section titled "Lus par an": a bar chart with, for each year that has a `<year>.md` file, TWO vertical bars side by side — the finished books (READ) count in blue and the abandoned books (ABANDONED) count in red. The two bars of one year SHALL be tight together, with a wider gap between one year's pair and the next; the year label SHALL appear once, centered under its pair. In single-year mode the section SHALL NOT be rendered at all.

#### Scenario: All-mode shows the section

- **WHEN** the scope is "Toutes" and the repo has 2025.md (2 READ, 1 ABANDONED) and 2027.md (1 READ, 1 ABANDONED)
- **THEN** the last section, titled "Lus par an", shows two bar pairs: 2025 with bars of heights proportional to 2 (blue) and 1 (red), 2027 with bars 1 (blue) and 1 (red), labeled "2025" and "2027" under their pairs

#### Scenario: Single-year mode hides the section

- **WHEN** a single year (e.g. 2026) is selected in the /stats year picker
- **THEN** no "Lus par an" section is rendered

### Requirement: Bar colors and legend of "Lus par an"

The system SHALL color the finished bar with the blue at the bottom-left of the Settings color picker (`COLOR_PALETTE[6]`, `#4363d8`) and the abandoned bar with the red at the first position of the first row (`COLOR_PALETTE[0]`, `#e6194b`) — both referenced from `COLOR_PALETTE` so they follow the palette. UNDER the chart the system SHALL show a legend associating each color with its meaning: a colored dot + "livres finis" for blue, a colored dot + "livres abandonnés" for red.

#### Scenario: Legend

- **WHEN** the "Lus par an" section renders
- **THEN** under the bars a legend line shows a blue dot with "livres finis" and a red dot with "livres abandonnés"

### Requirement: Rotated count labels just above each bar

The system SHALL show, JUST ABOVE each bar (the bar being its own bottom-aligned column, so the count floats at the bar's own top, not all aligned at the top of the chart), its count as a number ROTATED -90° (`transform: [{ rotate: '-90deg' }]`), on a SINGLE line (`numberOfLines = 1`, so a multi-digit count does not wrap into stacked digits) in a count zone 40 px wide and sized in height so a 3-digit number fits — wide enough that the single line is not ellipsized ("…"); the bars themselves SHALL be narrow (~12–14 px).

#### Scenario: Count label follows its bar's top

- **WHEN** a year has 12 finished books and another has 2
- **THEN** "12" sits just above the tall blue bar and "2" just above the short one, both rotated -90° on one line

### Requirement: Horizontal scroll of "Lus par an"

The system SHALL place the "Lus par an" chart in a HORIZONTAL scroll view where each year pair has a fixed minimum width, so with many years the chart scrolls horizontally instead of being squeezed.

#### Scenario: Many years

- **WHEN** "Toutes" covers 12 year files on a 400 pt wide screen
- **THEN** the chart is wider than the screen and scrolls horizontally, each year pair keeping its fixed width

### Requirement: Per-year data of "Lus par an"

`LoadStats.statsFor('all')` SHALL return `perYear: { year, read, abandoned }[]` in `StatsData` — one entry per `<year>.md` file, ascending by year, `read`/`abandoned` being that file's READ/ABANDONED book counts (a year with zero terminated books still appears, with both counts 0); for a single-year scope `perYear` SHALL be empty.

#### Scenario: Per-year counts

- **WHEN** 2025.md has 2 READ + 1 ABANDONED and 2027.md has 1 READ + 0 ABANDONED and scope is "Toutes"
- **THEN** `perYear` is `[{ year: 2025, read: 2, abandoned: 1 }, { year: 2027, read: 1, abandoned: 0 }]`
