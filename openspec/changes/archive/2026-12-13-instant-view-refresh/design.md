# Design

## Decision: one shared store per data kind, written by every write path

Today `PalDataStore` (ui/pal-data.ts) is reloaded only by sync paths (manual Sync button in settings.ts, startup flush in routes.ts). Item writes go through `editPalFile` (domain/workflows/pal-write.ts) and only update the writing view's local signal; `/pal` passes `null` as the store to `currentPal` (pal-year.ts), and `/stats` keeps only its resolved input.

The fix keeps the existing pattern and makes it universal:

```
WRITE / SYNC                          STORE                          VIEWS (alive in the stack)
─────────────────────────────────     ─────────────────────────────  ─────────────────────────────
AddItem / MoveItem / EditItem   ─┐
SaveColors / SaveImplicitTags  ─┼─>  PalDataStore.load() ──────────> /home  (currentPal(pal, store))
InitUsername / SaveSettings     ─┤    (+ stats + config data) ───> /pal   (currentPal(pal, store))
Sync manuel / startup / push     ─┘                                ──> /stats (subscribes too)
debounced / flush background                                          /settings sections
```

- `PalDataStore.load()` is called by `editPalFile` on success (single funnel for all PAL writes) and by every sync path after a successful pull — `settings.ts onSync` and `routes.ts initialRedirect` already do it; `write-scheduler.ts pushNow()` and `flush()` must be added (background flush on app hide included, app.ts flushOnHide).
- `/pal` passes the store to `currentPal` instead of `null` (keeping its local optimistic updates on top).
- `/stats` subscribes to a store-backed signal for its scope: on store reload it recomputes `LoadStats.statsFor(scope)`; on year change it reloads as today.
- Config writes (colors/implicitTags) refresh the same store's config part so list colors and meta lines update.

## Data-dependency graph

The view → data → source graph is documented for the team in `docs/view-data-dependencies.md` (added with this change).

## Alternatives considered

- **Per-view reload on activation (router events)**: rejected — the native stack keeps views alive, so "on activation" does not fire when returning to a kept-alive view; the user-visible bug (home stale after a /pal move) is exactly this case.
- **File-watching the git worktree**: rejected — no file watcher on the Expo sandbox; polling is wasteful. Writes are known at the use-case level, so notifying there is exact and cheap.
