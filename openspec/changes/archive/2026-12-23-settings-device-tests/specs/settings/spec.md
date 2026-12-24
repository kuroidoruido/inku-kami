# Spec Delta

## Purpose

Add device-level (emulator) test coverage for the `/settings` screen's "Développeur" section:
the debug-mode toggle and the commit/push countdown status lines must be exercised on real
native views, not only against the fake native layer of the Node tests.

## ADDED Requirements

### Requirement: Device test coverage of the Développeur section

The system SHALL have a device test — `src/ui/settings/settings.device.ts`, run inside the
running app on the Android emulator via `npx vitest --project android`, using
`@ng-native/testing/device` — that renders the settings screen and verifies: (a) 6 consecutive
taps on the version toggle debug mode on (persisted via the secure store, with a toast) and
the "Développeur" section (`testID` `debug-section`) appears on the real native views; (b) while
no write-scheduler debounce timer is pending, the `commit-countdown` and `push-countdown`
testIDs render the "Pas de commit en attente" / "Pas de push en attente" fallbacks; (c) after a
recorded write action (with the commit and push debounce deadlines pending), the same testIDs
render "Commit dans X s" / "Push dans X s", and when the commit deadline clears, the commit line
falls back to "Pas de commit en attente" while the push countdown remains.

#### Scenario: Debug toggle and section on a real device

- **WHEN** the settings screen renders on the Android emulator and the version is tapped 6 times
- **THEN** debug mode is persisted on and the "Développeur" section (`debug-section`)
  appears with real native views

#### Scenario: Countdowns and fallbacks on a real device

- **WHEN** debug mode is on and a write action is recorded (commit/push debounce deadlines
  pending)
- **THEN** `commit-countdown` / `push-countdown` render "Commit dans X s" / "Push dans X s"
  on the device, and with no timer pending they render the "Pas de … en attente" fallbacks
