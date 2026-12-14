# Design

## Data flow

```
all <year>.md files (GitPort.listWorkFiles + readWorkFile, like LoadStats.listYearFiles)
  → parsePal each → flat item list (all statuses: READ, ABANDONED, READING, TO_READ)
  → searchItems(items, query)   [pure, src/domain/search.ts]
  → SearchResult[] { item, titleMatch?: {start,length}, tagMatch?: {field, value, start, length} }
  → /search renders rows (PalItemRowComponent without the ⋮ button), bold segments
```

The /search route resolves the all-years item list once (like `palResolver` resolves the current PAL); the component also recomputes on `PalDataStore` reload (reactive-refresh), re-running the current query.

## Query parsing (mirrors the PAL META grammar, src/domain/pal.ts)

- `((x))` → field `type`; `{x}` → `source`; `[[x]]` → `bought-state`; `[k = v]` → canonical key k.
- Aliases for search: `book-type` ≡ `type` (so `[book-type = manga]` ≡ `((manga))`); the parser's own keys (`type`, `source`, `bought-state`, `auteur`, `started`, `ended`, `note`, `language`) map to the PalItem fields; any other key matches `item.extra[k]`.
- A query WITHOUT any marker → substring match on `item.title`.
- All matching case-insensitive (`toLowerCase` on both sides); tag values match by substring too (e.g. `((manga))` matches type "manga"; `[[neuf]]` matches boughtState "neuf").

## Highlight ranges

- Title match: `{ start, length }` of the matched substring in `item.title` (first occurrence, case-insensitive).
- Tag match: `{ field, value }` — the UI bolds the value inside the rendered meta/tag text of the row (e.g. `((manga))` bolds "manga" in the meta line "…, manga, …").

## UI

- Home: round `<pressable>` with 🔍 right after the greeting `<text>`, `accessibilityLabel="rechercher un livre"`, `(press)` → `router.navigate(['/search'])`.
- /search (`src/ui/search/search.ts`): `safe-area-view` + `scroll-view` (SCROLL_END_PADDING); top `<text-input>` (autofocus not required) with `(changeText)` → query signal → computed results; grey-light hint lines under the field with examples; empty query → centered "Aucun livre à afficher"; non-empty → "N livre(s) trouvé(s)" then rows.
- Rows: reuse `PalItemRowComponent` with a new `withActions = input(true)` — search passes `false` to hide the ⋮ button. Title rendered as three inline `<text>` segments (before / bold match / after) when there is a titleMatch. When the match is a TAG, the row's second line shows the tag's VALUE alone, bold, WITHOUT the tag markers (`[[neuf]]` → just "neuf" bold) appended to the meta line. The started/ended dates line is shown exactly like the /pal complete view (`palDatesLine` in pal-meta.ts, shared).

## Alternatives considered

- Searching only the current PAL year (like Home): rejected — the user wants all years.
- Exact tag equality instead of substring: rejected — substring is consistent with title matching and with the user's examples.
- A navbar entry for /search: rejected — the user asked for a Home button only.
