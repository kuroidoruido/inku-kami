# search-view Specification

## Purpose

Provide a /search screen that finds books across ALL year files of the repo, by title or by any tag, from a round search button on the Home.



## Requirements

### Requirement: Search button on the Home

The system SHALL show, on the Home on the line right after the greeting ("Bonjour, xxx !"), a ROUND button with a magnifier glyph (🔍), with `accessibilityLabel` "rechercher un livre", navigating to `/search` when pressed.

#### Scenario: Button navigates to /search

- **WHEN** the user presses the 🔍 button on the Home
- **THEN** the app navigates to the /search view

### Requirement: /search layout — field, hints, empty message

The system SHALL show on `/search`: a text field at the TOP of the screen; under it, hints in light grey with concrete search examples (e.g. `manga`, `((manga))` / `[book-type = manga]`, `[[neuf]]`, `[auteur = …]`, `[ended = 2022-12-21]`); while the field is EMPTY, the centered message "Aucun livre à afficher" in the middle of the screen.

#### Scenario: Empty query

- **WHEN** /search opens (empty field)
- **THEN** the hints are shown under the field and "Aucun livre à afficher" is centered, with no result rows

### Requirement: Search runs on every keystroke over ALL years

The system SHALL run the search as soon as a character is typed in the field, over the books of ALL `<year>.md` files of the repo (every status: READ, ABANDONED, READING, TO READ). Between the field and the results it SHALL show "XX livres trouvés" (or "1 livre trouvé" when exactly one).

#### Scenario: Result count line

- **WHEN** the query matches 3 books
- **THEN** the line "3 livres trouvés" is shown between the field and the results; with 1 match, "1 livre trouvé"

### Requirement: Results as a list like the complete view, without the actions menu

The system SHALL show the matching books as a list of rows in the same layout as the /pal complete view (color bar, title, meta line, dates), WITHOUT the ⋮ actions button at the end of the row.

#### Scenario: Row layout

- **WHEN** results are shown on /search
- **THEN** each row shows the book like on /pal but has no "Actions pour …" button

### Requirement: Query semantics — tag markers or title, case-insensitive

The system SHALL match the query case-insensitively: if the query carries a tag marker (`((x))`, `{x}`, `[[x]]`, `[k = v]`) it SHALL match against the item's corresponding canonical field — `((x))` and `[type = x]` and `[book-type = x]` all match the book type, `{x}` / `[source = x]` the source, `[[x]]` / `[bought-state = x]` the bought-state, `[auteur = v]` the authors, `[started/ended/note/language = v]` those fields, any other `[k = v]` the extra key `k` — otherwise the query SHALL match as a substring of the book's TITLE.

#### Scenario: Title match

- **WHEN** the library holds "Ikigami Tome 1" and "Tom Sawyer" and the query is "a"
- **THEN** only "Tom Sawyer" matches (the "a" of its title); "Ikigai" has no "a" in its title

#### Scenario: Title match is case-insensitive

- **WHEN** the query is "m" and the titles are "Ikigami Tome 1" and "Tom Sawyer"
- **THEN** both match ("m" in "Tome" and in "Tom")

#### Scenario: Type tag via ((..)) or [book-type = …]

- **WHEN** the query is "((manga))" (or equivalently "[book-type = manga]") and only "Ikigai Tome 1 ((manga))" has the type manga
- **THEN** only Ikigami matches

#### Scenario: Bought-state tag

- **WHEN** the query is "[[neuf]]" and "Tom Sawyer" carries `[[occasion]]` while "Manga Issoho" carries `[[neuf]]`
- **THEN** only the neuf book matches

### Requirement: Matched text is bold; the matched tag is shown on the second line; dates like /pal

The system SHALL render the matched part of the TITLE in bold (font-weight 700); when the match is a TAG, the row's second line SHALL show the tag's VALUE alone, in bold, WITHOUT the tag markers, appended after a COMMA like the other meta parts (e.g. query "((manga))" shows "…, manga" with "manga" bold on the meta line; query "[[neuf]]" shows "neuf" bold; query "[foo = bar]" shows "bar" bold). Every result row SHALL also show the started/ended dates line exactly like the /pal complete view ("yyyy-MM-dd -> yyyy-MM-dd", a missing side omitted).

#### Scenario: Bold title segment

- **WHEN** the query is "saw" and the result is "Tom Sawyer"
- **THEN** "Saw" is bold inside the title, the rest is not

#### Scenario: Bold tag value shown on the second line, without markers

- **WHEN** the query is "[[ebook]]"
- **THEN** each result row's second line shows "ebook" in bold (no "[[…]]" markers)
- **WHEN** the query is "[foo = bar]"
- **THEN** each result row's second line shows "bar" in bold (no "[foo = …]" markers)

#### Scenario: Dates line

- **WHEN** a result book has `ended = 2022-12-21` and no `started`
- **THEN** its row shows the dates line "-> 2022-12-21"
