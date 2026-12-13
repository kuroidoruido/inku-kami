# Tasks

## 1. Shared refresh channel

- [x] 1.1 `pal-write.ts`: after a successful write, reload `PalDataStore` (inject or callback — domain stays UI-free: the reload is triggered from the use cases AddItem/MoveItem/EditItem, or via a port) — Node tests
- [x] 1.2 `write-scheduler.ts`: `pushNow()` and `flush()` reload the store after a successful pull (same port/callback as 1.1) — Node tests
- [x] 1.3 `PalDataStore`: also carry config (colors/implicitTags) refresh for SaveColors/SaveImplicitTags/InitUsername

## 2. Views subscribe

- [x] 2.1 `pal-year.ts`: `currentPal(this.pal, store, ...)` — complete view follows the store (keeps its optimistic local updates)
- [x] 2.2 `stats.ts`: subscribe to the store; recompute `LoadStats.statsFor(current scope)` on store reload
- [x] 2.3 Component tests: a write in one view updates the other mounted views; stats recompute on move-to-READ; each sync path triggers the refresh

## 3. Docs + verification

- [x] 3.1 `docs/view-data-dependencies.md`: data-dependency graph of the views (added with the change)
- [x] 3.2 `npm test`, `npm run typecheck`, `npm run lint` all green

## Workflow follow-up

- After implementation: `openspec-verify-change instant-view-refresh`, then archive (sync the `reactive-refresh` delta into `openspec/specs/`).
