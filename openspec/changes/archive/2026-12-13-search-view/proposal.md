# Proposal

## Why

There is no way to find a book in the library except scrolling /pal. A search view lets the user locate a book by title or by any of its tags (type, source, bought-state, author, dates…), across ALL year files.

## What Changes

- A **round button with a 🔍 glyph** on the Home, on the line right after the greeting ("Bonjour, xxx !"), with `accessibilityLabel` "rechercher un livre", navigating to the new **/search** route ("Search").
- The **/search view**: a text field at the top; under it, grey-light hints with concrete examples (`manga`, `((manga))` / `[book-type = manga]`, `[[neuf]]`, `[auteur = …]`, `[ended = 2022-12-21]`); while the field is empty, the centered message "Aucun livre à afficher".
- As soon as a character is typed, the search runs and matching books are listed (same row layout as the /pal complete view, WITHOUT the ⋮ actions button). Between the field and the results: "XX livres trouvés" / "1 livre trouvé".
- **Search semantics** (pure domain function over ALL `<year>.md` files, all statuses): the query is matched case-insensitively — if it carries a tag marker (`((x))`, `{x}`, `[[x]]`, `[k = v]`) against the item's canonical field (`book-type` is an alias of `type`; `((..))`=type, `{..}`=source, `[[..]]`=bought-state, `[auteur = …]`=authors…), otherwise against the **title** (substring).
- **Highlighting**: the matched part of the title is bold; when the match is a tag, the tag's value is bold in the row's meta line.
- Results refresh with the shared store (reactive-refresh), like /pal and /stats.

## Capabilities

### Added Capabilities

- `search-view`: the /search screen and its search semantics (delta in `specs/search-view/spec.md`).

### Modified Capabilities

- `home`: the search button under the greeting (if a home spec exists) — otherwise covered by `search-view`.

## Impact

- `src/domain/search.ts` (new, pure) + tests: query parsing (tag markers + aliases), title/tag matching, case-insensitivity, match ranges for highlighting, all-years aggregation.
- `src/ui/search/search.ts` (new component) + route in `src/ui/routes.ts`; search button in `src/ui/home/home.ts`; `PalItemRowComponent` gets an optional flag to hide the ⋮ button; bold segments via nested `<text>`.
- `src/ui/search/search.test.ts`, `home.test.ts` addition.
