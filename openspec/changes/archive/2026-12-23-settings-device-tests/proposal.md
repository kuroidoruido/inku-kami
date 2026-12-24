# Proposal

## Why

The settings screen's Développeur section (debug-mode toggle plus the commit/push countdowns
added in `2026-12-23-settings-debug-countdowns`) is currently covered only by Node tests
(`settings.test.ts`) against a fake native layer. Nothing exercises it on real native views:
the 6-tap version toggle, the section appearing in the real bundle, and the countdown lines
(`commit-countdown` / `push-countdown`) rendered by the platform's own text measurement.

## What Changes

- `src/ui/settings/settings.device.ts` (new): a device test, run inside the running app on the
  Android emulator via `npx vitest --project android`, following the pattern of
  `src/ui/app.device.ts` and `src/ui/pal-year/pal-drag.device.ts` (`render` / `screen` / `press`
  from `@ng-native/testing/device`). It renders `SettingsComponent` with the shared
  `mocks()` providers and covers:
  - 6 consecutive taps on the version reveal the Développeur section (`debug-section`),
    persisting debug mode (`setDebug(true)` + toast);
  - with no debounce timer pending, the `commit-countdown` / `push-countdown` testIDs render
    the "Pas de commit en attente" / "Pas de push en attente" fallbacks;
  - after a `scheduler.record(...)` (with the mock's debounce deadlines set), the same testIDs
    render "Commit dans X s" / "Push dans X s"; when the commit deadline clears, the commit
    line falls back to "Pas de commit en attente" while the push countdown remains.
- `openspec/changes/2026-12-23-settings-device-tests/specs/settings/spec.md`: delta on the
  `settings` capability recording this device-level coverage.

No production code changes; no existing file is modified.

## Capabilities

### Modified Capabilities

- `settings`: device-level (emulator) coverage of the Développeur section and its countdowns
  (delta in `specs/settings/spec.md`).

## Impact

- One new test file `src/ui/settings/settings.device.ts` plus this change's artifacts.
  `npm test` (node project), `npm run typecheck` and `npm run lint` stay green; the device
  run itself needs the Android SDK/emulator (`npx vitest --project android`).
