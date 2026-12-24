# Tasks

- [x] 1.1 Openspec change artifacts: `.openspec.yaml`, `proposal.md`, `design.md`, `tasks.md`,
      delta `specs/settings/spec.md` (ADDED device-coverage requirement)
- [x] 1.2 `src/ui/settings/settings.device.ts`: render `SettingsComponent` with the shared
      `mocks()` providers on the device; 6 taps on the version reveal `debug-section`
      (`setDebug(true)` + toast)
- [x] 1.3 Assert the "Pas de commit/push en attente" fallbacks on `commit-countdown` /
      `push-countdown` when no timer is pending
- [x] 1.4 After `scheduler.record(...)` + mock deadlines set, assert both countdown testIDs
      render "Commit dans X s" / "Push dans X s"; after clearing the commit deadline, the
      commit fallback returns while the push countdown remains
- [x] 1.5 Run `npm test` (node), `npm run typecheck`, `npm run lint` — all green
- [x] 1.6 Run `npx vitest --project android` on the emulator — GREEN: 3 passed (3),
      `src/ui/settings/settings.device.ts` (1 test, ~0.8 s), exit code 0
