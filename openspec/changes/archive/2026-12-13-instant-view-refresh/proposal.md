# Proposal

## Why

Views read the repo files through route resolvers (once, at navigation) plus a `PalDataStore` signal that only sync paths reload today. A write done in one view therefore does not show up in the other mounted views until a reload or a re-navigation: moving a book to the top of "à lire" in the /pal complete view leaves /home stale, and moving a book to READ does not update the /stats counts while /stats is open. Every write — local item/config edits AND every sync (manual button, startup, debounced push, background flush), which can pull third-party changes — must refresh all mounted views at once, without relaunching or re-navigating.

## What Changes

- New capability `reactive-refresh` (spec delta in `specs/reactive-refresh/spec.md`): any successful write refreshes every mounted view showing that data, directly (lists) or indirectly (/stats counts/donut, list colors, meta lines).
- Mechanism: the shared `PalDataStore` becomes the single refresh channel for ALL writes — item writes (`editPalFile` callers: AddItem/MoveItem/EditItem) reload it on success, and every sync path (manual Sync button, startup flush in `initialRedirect`, debounced push `pushNow`, background `flush` on app hide) reloads it after a successful pull, not only the manual button and startup as today.
- `/pal` and `/stats` subscribe to the store like /home does (`currentPal(pal, store)` instead of `null`; stats follows the store for its scope).
- `docs/view-data-dependencies.md`: the data-dependency graph of the app's views (who reads what, from which files, and which writes/syncs refresh them).

## Capabilities

### Added Capabilities

- `reactive-refresh`: instant refresh of all mounted views after any write (local or pulled by a sync).

## Impact

- `src/domain/workflows/pal-write.ts` (or the item use cases): reload the store after a successful write.
- `src/domain/workflows/write-scheduler.ts` (`pushNow`, `flush`): reload the store after a successful pull.
- `src/ui/pal-data.ts`: extended to also carry stats/colors refresh, or a sibling store; `src/ui/current-pal.ts` unchanged in shape.
- `src/ui/pal-year/pal-year.ts`, `src/ui/stats/stats.ts`: subscribe to the store.
- `docs/view-data-dependencies.md`: new doc with the dependency graph.
- Tests: a write in one view updates the other mounted views (component tests with the store), stats recompute on write, each sync path triggers the refresh.
