# Spec Delta

## Purpose

Add Source, État d'achat and Langue distribution sections to /stats (same model as the book-type donut), and give every chart section a title naming its data.

## ADDED Requirements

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
