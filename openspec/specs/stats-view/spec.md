# stats-view Specification

## Purpose

Provides a `/stats` screen that overviews the TERMINATED PAL books (status READ or ABANDONED) as donut charts — for one year or aggregated over all years ("Toutes") — using the color palette defined in Settings, so the user sees the distribution of their reading at a glance.

## Requirements

### Requirement: Stats scope is the terminated books only

The system SHALL count, in every stat (donut slices, legend counts and percentages, total), ONLY the books whose status is READ or ABANDONED ("terminés"); READING and TO_READ books SHALL be excluded from the scope of every shown stat.

#### Scenario: In-progress and to-read books are not counted

- **WHEN** a year file holds 2 READ, 1 ABANDONED, 3 READING and 4 TO_READ books
- **THEN** the stats' total is 3 (2 READ + 1 ABANDONED) and no legend line covers the READING/TO_READ books

### Requirement: Stats entry in the navigation bar

The system SHALL show a "Stats" entry in the bottom navigation bar BETWEEN Home and Settings, with a monochrome donut-like text glyph (e.g. `◔`) rendered at the SAME VISUAL SIZE as the Settings glyph (`⚙`), navigating to `/stats`.

#### Scenario: Navbar order

- **WHEN** the app shows the bottom navigation bar
- **THEN** the entries are Home, Stats, Réglages, in that order

#### Scenario: Glyph sizes match

- **WHEN** the app shows the bottom navigation bar
- **THEN** the Stats glyph `◔` occupies the same visual size as the Settings glyph `⚙` (a per-entry glyph size compensates the smaller font metrics of `◔`)

#### Scenario: Icons aligned

- **WHEN** the app shows the bottom navigation bar with glyphs of different font sizes
- **THEN** every glyph box has the SAME height (a fixed line-height on the glyph class), so the icons and their labels stay aligned in a row

### Requirement: Year picker with an "all" aggregate

The system SHALL show, on the first line of `/stats` aligned to the RIGHT, the same year dropdown as the `/pal` complete view (the years that have a `<year>.md` file, most recent first) PLUS a "Toutes" entry; choosing "Toutes" SHALL aggregate the stats over ALL year files of the repo.

#### Scenario: Aggregate all years

- **WHEN** the user picks "Toutes" in the `/stats` year picker
- **THEN** the type counts cover every `<year>.md` file in the repo

### Requirement: Year bounds line

The system SHALL show, on the second line, the shown range as in `/pal` — start left-aligned, end right-aligned, `dd/MM/yyyy`; in "Toutes" mode SHALL be the minimum start and the maximum end across all year files, where each file WITHOUT a declared `startOfYear` counts as `<its-year>-01-01` and each file WITHOUT a declared `endOfYear` counts as `<its-year>-12-31` (per-file defaults, THEN min/max).

#### Scenario: All-years bounds

- **WHEN** 2025.md declares `startOfYear: 2025-03-01` and 2027.md declares `endOfYear: 2028-02-28` and "Toutes" is selected
- **THEN** the line shows `01/03/2025` on the left and `28/02/2028` on the right

#### Scenario: All-years bounds with per-file defaults

- **WHEN** 2025.md declares `startOfYear: 2025-03-01` (no endOfYear) and 2027.md declares nothing and "Toutes" is selected
- **THEN** the line shows `01/03/2025` on the left (min of 2025-03-01 and 2027-01-01) and `31/12/2027` on the right (max of 2025-12-31 and 2027-12-31)

### Requirement: Chart sections separated by dividers

The system SHALL render the charts as sections separated by horizontal dividers (the shared divider component), one section per chart; the first section is the book-type distribution.

#### Scenario: One donut section for now

- **WHEN** `/stats` renders
- **THEN** exactly one chart section is shown (book types), with a divider above the content

### Requirement: Donut sizing, hole, full slices and slice borders

The system SHALL draw each donut as a ring of **80% of the screen width** in outer diameter, with a center hole of about **20% of the screen width**; the slices SHALL TOGETHER FILL THE WHOLE RING (360°, no gap): each slice is rendered as one or more rotated border-segment views of at most 90° each, so a slice of any angle covers its full sweep. The donut SHALL carry a **2 px border around the outer ring** and a **2 px border around the center hole**, and a **2 px radial separator line SHALL be drawn ON TOP of the slices at each boundary between two slices** so that adjacent grey slices remain distinguishable; all these borders SHALL be `var(--color--text)` — black in the light theme, white in the dark theme. The donut SHALL be built from plain views (no new native dependency), plus a center disc in the background color for the hole.

#### Scenario: Sizes from the screen width

- **WHEN** the screen is 400 pt wide
- **THEN** the donut's outer diameter is 320 pt and the hole about 80 pt

#### Scenario: A slice wider than 90° fills its whole sweep

- **WHEN** one type covers 50% of the scope
- **THEN** its slice covers a full 180° arc of the ring (rendered as two 90° border-segments), leaving no empty arc

### Requirement: Slice colors from the Settings palette

The system SHALL color each slice with the `colors.type` entry of `config.json` for that book type (the palette edited in Settings → Couleurs), falling back to grey when the type has no color; books without a type SHALL be grouped under a grey slice.

#### Scenario: Uncolored type is grey

- **WHEN** the type `manga` has no `colors.type` entry
- **THEN** its slice is grey

### Requirement: Legend under the donut

The system SHALL show, UNDER the donut, one legend line per type: a small colored circle, the type name, then in parentheses the percentage and the count followed by "livres" — e.g. `⃝ roman (18% / 20 livres)`; percentages are of the shown scope (selected year or all), counts are terminated-book counts ("livre" singular when the count is 1).

#### Scenario: Legend format

- **WHEN** 20 of 111 terminated books of the scope are `roman`
- **THEN** the legend line reads `⃝ roman (18% / 20 livres)`

#### Scenario: Singular count

- **WHEN** exactly 1 terminated book of the scope is `manga`
- **THEN** the legend line reads `⃝ manga (100% / 1 livre)`
