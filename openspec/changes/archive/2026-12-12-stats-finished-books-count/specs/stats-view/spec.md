# Spec Delta

## Purpose

Adds a first section to the `/stats` screen: the absolute counts of finished (READ) and abandoned (ABANDONED) books of the shown scope — no chart, just the two numbers separated by a vertical bar.

## ADDED Requirements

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
