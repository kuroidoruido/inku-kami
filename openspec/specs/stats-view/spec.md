# stats-view Specification

## Purpose

Provides a `/stats` screen that overviews the TERMINATED PAL books (status READ or ABANDONED) as donut charts — for one year or aggregated over all years ("Toutes") — using the color palette defined in Settings, so the user sees the distribution of their reading at a glance.

## Requirements

### Requirement: Counts section as the first section of /stats

The system SHALL show, as the FIRST section of `/stats` (above the type donut, separated from it by the shared horizontal divider), the number of finished books (READ) and the number of abandoned books (ABANDONED) of the shown scope (selected year or "Toutes"): two side-by-side halves, the finished count on the LEFT and the abandoned count on the RIGHT, separated by a thin vertical bar.

#### Scenario: Section layout

- **WHEN** `/stats` renders for a scope with 20 finished and 3 abandoned books
- **THEN** the first section shows "20" on the left and "3" on the right of a vertical bar, above the donut section

#### Scenario: All-mode aggregates the counts

- **WHEN** "Toutes" is selected and 2025.md has 2 READ and 2027.md has 1 READ + 1 ABANDONED
- **THEN** the section shows 3 finished on the left and 1 abandoned on the right

### Requirement: Labels and number styles of the counts section

The system SHALL show, ABOVE each number, the label "livres finis" (left) / "livres abandonnés" (right) in the plain small style of the authors line of the /pal complete view (13 px, muted text color); the numbers SHALL be large (~40 px) so they fill the section, the FINISHED count in bold, the abandoned count NOT bold. No chart SHALL be rendered in this section.

#### Scenario: Bold finished count only

- **WHEN** `/stats` renders the counts section
- **THEN** the finished number is bold (font-weight 700) and the abandoned number is normal weight, both ~40 px, with their 13 px muted labels above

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

The system SHALL draw each donut with react-native-svg — one `<circle>` per slice (`stroke` = slice color, `strokeWidth` = ring thickness, `strokeDasharray`/`strokeDashoffset` for the arc, with 0° at the top) — as a ring of **80% of the screen width** in outer diameter, with a center hole of about **20% of the screen width**; the slices SHALL TOGETHER FILL THE WHOLE RING (360°, no gap). The donut SHALL carry a **2 px border around the outer ring** and a **2 px border around the center hole**, and each boundary between two slices SHALL show a **2 px separator** — the gap between dashes revealing an underlay circle in the text color, no separate separator elements. All these borders SHALL be the text color: black (`#101014`) in the light theme, white (`#ffffff`) in the dark theme, plus a center disc in the background color for the hole.

#### Scenario: Sizes from the screen width

- **WHEN** the screen is 400 pt wide
- **THEN** the donut's outer diameter is 320 pt and the hole about 80 pt

#### Scenario: A slice of any angle covers exactly its sweep

- **WHEN** one type covers 50% of the scope
- **THEN** its slice covers exactly a 180° arc of the ring, bounded by 2 px separators on both sides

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

### Requirement: Donut slices and legend ordered alphabetically by type

The system SHALL order the donut's slices (starting at 12 o'clock, clockwise) and the legend lines ALPHABETICALLY by type name (locale-aware comparison), not by book count.

#### Scenario: Alphabetical order

- **WHEN** the scope holds 3 `manga`, 2 `BD` and 1 `roman` terminated books
- **THEN** the legend lists `BD`, `manga`, `roman` in that order, and the donut's first slice at 12 o'clock is `BD`

### Requirement: Chart sections carry a title

The system SHALL show, at the top of EVERY chart section (donut sections), a title naming the shown data — "Type", "Source", "État d'achat", "Langue" (the Settings color-group labels). The first section (finished/abandoned counts) SHALL have NO title. Chart sections SHALL stay stacked vertically in the /stats scroll list, separated by the shared dividers.

#### Scenario: Section titles

- **WHEN** /stats renders
- **THEN** the sections are, top to bottom: counts (no title), "Type", "Source", "État d'achat", "Langue" — each chart section with its title above its donut

### Requirement: Source distribution section

The system SHALL show, as a chart section titled "Source", the distribution of the scope's terminated books by source: one donut slice and one legend line per source, alphabetical, colored by `colors.source` (grey fallback). A book's effective source is its explicit `{source}`/`[source = …]` tag, ELSE the `implicitTags.source` value of config.json; a book with neither SHALL be grouped under a grey "(sans source)" slice.

#### Scenario: Implicit source counts

- **WHEN** `implicitTags.source` is "librairie" and a terminated book has no source tag
- **THEN** the book is counted in the "librairie" slice of the Source donut

#### Scenario: No source at all

- **WHEN** no `implicitTags.source` is set and a terminated book has no source tag
- **THEN** the Source donut has a grey "(sans source)" slice counting it

### Requirement: Bought-state distribution section

The system SHALL show, as a chart section titled "État d'achat", the distribution of the scope's terminated books by bought-state: one donut slice and one legend line per state, alphabetical, colored by `colors.bought-state` (grey fallback). A book's effective bought-state is its explicit `[[state]]`/`[bought-state = …]` tag, ELSE `implicitTags["bought-state"]`; a book with neither SHALL be grouped under a grey "(sans état d'achat)" slice.

#### Scenario: Implicit bought-state counts

- **WHEN** `implicitTags["bought-state"]` is "neuf" and a terminated book has no bought-state tag
- **THEN** the book is counted in the "neuf" slice of the "État d'achat" donut

### Requirement: Bottom space at the end of every scrollable screen

The system SHALL end every scrollable screen (home, /pal, /stats) with the same bottom padding — the shared `SCROLL_END_PADDING` (content gap + the ~52 pt navigation bar, the end space the settings screen gets from its last section's padding) — so the last line of a long list is never glued to the tab bar.

#### Scenario: Long /stats list

- **WHEN** /stats shows its chart sections and the list is scrolled to the end
- **THEN** the last legend line sits above the tab bar with the shared bottom padding, not glued to it

### Requirement: Language distribution section

The system SHALL show, as a chart section titled "Langue", the distribution of the scope's terminated books by language: one donut slice and one legend line per language, alphabetical, colored by `colors.language` (grey fallback). A book's effective language is its explicit `[language = …]` tag, ELSE `implicitTags.language`; a book with neither SHALL be grouped under a grey "(sans langue)" slice.

#### Scenario: Implicit language counts

- **WHEN** `implicitTags.language` is "français" and a terminated book has no language tag
- **THEN** the book is counted in the "français" slice of the "Langue" donut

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
  Add a "Par mois" bar-chart section to the YEAR views of /stats (never in "Toutes"), showing per month of the year's [startOfYear, endOfYear] range the finished (READ) and abandoned (ABANDONED) counts, on the same bar model as "Lus par an".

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
