# Tasks

## 1. Domain: the search function

- [x] 1.1 `src/domain/search.ts` (pure) + `search.test.ts`: `searchItems(items, query)` — tag-marker parsing (`((..))`/`{..}`/`[[..]]`/`[k = v]`, alias `book-type`→`type`, parser keys → PalItem fields, else `extra`), title fallback, case-insensitive substring, match ranges for highlighting; `allYearItems(git, store)`-style aggregation over every `<year>.md` (like LoadStats.listYearFiles) — tests with the user's Ikigai/Tom Sawyer example ("a", "m", "((manga))", "[book-type = manga]", "[[neuf]]")

## 2. UI: /search view + home button

- [x] 2.1 Route `{ path: 'search', component: SearchComponent, resolve: { items: searchItemsResolver } }` in `routes.ts`; resolver loads all year files' items (GitPort + ConnectionStorePort)
- [x] 2.2 `src/ui/search/search.ts`: text field on top, grey hint examples, "Aucun livre à afficher" when empty, "N livre(s) trouvé(s)" + result rows; `(changeText)` triggers; recompute on PalDataStore reload (reactive-refresh)
- [x] 2.3 Rows reuse `PalItemRowComponent` with a new `withActions` input (default true) to hide the ⋮ button; bold matched segments via nested `<text>` (title match → bold in title; tag match → bold value in meta)
- [x] 2.4 Home: round 🔍 button after the greeting, `accessibilityLabel="rechercher un livre"`, navigates to /search
- [x] 2.5 Tests: `search.test.ts` (domain), `src/ui/search/search.test.ts` (empty message, count line, rows without actions, bold segments, keystroke trigger), `home.test.ts` (button present + navigates)

## 3. Verification

- [x] 3.1 `npm test`, `npm run typecheck` (incl. ngc AOT), `npm run lint` all green

## Workflow follow-up

- After implementation: verify, then archive (new main spec `openspec/specs/search-view/spec.md` created from the delta).
