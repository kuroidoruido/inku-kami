# Design

## Decision

Cover the settings screen's Développeur section with a **device test** — a `*.device.ts` file run
inside the running app on the Android emulator (`npx vitest --project android`) — rather than
extending the Node tests. The countdowns and the 6-tap debug toggle are UI behavior on real
native views; the existing `src/ui/app.device.ts` / `src/ui/pal-year/pal-drag.device.ts` show the
pattern.

## Approach

### Test file — `src/ui/settings/settings.device.ts`

- Imports `render`, `screen`, `press`, `settle` from `@ng-native/testing/device` (the device
  entry point has no `userEvent`: a tap is `await press(node)`; async waits are the `findBy*`
  queries plus `settle()`).
- Renders the real `SettingsComponent` with `render(SettingsComponent, { providers, inputs: {
  username: 'Camille' } })`, using the shared `mocks()` / `storedConnection()` from
  `src/ui/testing/app-test-setup.ts` — the same fakes as the Node `settings.test.ts`, so the
  real component runs against the fake `WriteScheduler` / `ConnectionStorePort` / ports even on
  the device (`render`'s `providers` override the app's wiring for the test host).
- Flow:
  1. Assert the version renders and `debug-section` is absent.
  2. `press` the version button (`getByRole('button', { name: "Version de l'application" })`) 6
     times; `await screen.findByTestId('debug-section')`; assert `setDebug(true)` + the toast.
  3. With no timer pending: `commit-countdown` / `push-countdown` show the
     "Pas de commit en attente" / "Pas de push en attente" fallbacks.
  4. `scheduler.record('…')` (a recorded write action) and set the mock's `commitDueAt` /
     `pushDueAt` signals, then `settle()`; assert both testIDs render "Commit dans X s" /
     "Push dans X s" (text checked on the testID node itself, via its serialized children).
  5. Clear `commitDueAt`, `settle()`; assert the commit line falls back to
     "Pas de commit en attente" while the push countdown is still ticking.

### Spec delta

`specs/settings/spec.md` gains an ADDED requirement: the `settings` capability SHALL have
device-level (emulator) coverage of the Développeur section — debug toggle, countdown testIDs
with text, and the "nothing pending" fallbacks — in `src/ui/settings/settings.device.ts`.

## Alternatives considered

- Node-only coverage: already exists (`settings.test.ts`); it cannot exercise real native text
  rendering or the real bundle, which is the point of a device test.
- Rendering the whole app and navigating to `/settings`: heavier and flakier than rendering the
  component directly with mock providers, and the existing device tests render components
  directly.
