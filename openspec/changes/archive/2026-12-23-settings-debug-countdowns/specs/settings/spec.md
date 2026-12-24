# Spec Delta

## Purpose

Make the write scheduler's debounce timers observable in the "Développeur" section of
`/settings`: a countdown to the next automatic commit (20 s debounce after the last write
action) and a countdown to the next automatic sync/push (60 s debounce after the last
commit).

## MODIFIED Requirements

### Requirement: À propos de and debug toggle

The system SHALL show the app version from the bundled manifest (the git tag's version in a built APK); 6 consecutive taps on the version within 2 s of each other SHALL toggle debug mode, persisted in the secure store under `inku-kami.debug`, with a system toast; when on, an extra "Développeur" section with an "Introspecter" button SHALL appear, opening `/debug`. That section SHALL also show two status lines for the write pipeline: while the corresponding debounce timer is pending, a countdown — "Commit dans X s" (testID `commit-countdown`, remaining time of the 20 s commit debounce while write actions are pending) and "Push dans X s" (testID `push-countdown`, remaining time of the 60 s push debounce after the last commit (the debounced push runs a full sync: pull --rebase + push)); when no timer is pending, a "nothing pending" message instead — "Pas de commit en attente" (testID `commit-countdown`) / "Pas de push en attente" (testID `push-countdown`). In particular `flush()` (manual Sync, app leaving the foreground, startup) SHALL clear both deadlines, so a stale countdown is never shown — the lines fall back to the "nothing pending" message.

#### Scenario: Enable debug

- **WHEN** the user taps the version 6 times quickly
- **THEN** debug mode is persisted on and the "Développeur" section appears

#### Scenario: Countdowns while timers are pending

- **WHEN** debug mode is on and a write action was recorded less than 20 s ago
- **THEN** the "Développeur" section shows "Commit dans X s" ticking down, and after the
  commit, "Push dans X s" ticking down from 60 s

#### Scenario: "Nothing pending" instead of a countdown when no timer is active

- **WHEN** debug mode is on and no commit / push is pending (in particular after a `flush()` — manual Sync, app leaving the foreground, startup — which clears both deadlines)
- **THEN** the Développeur section shows "Pas de commit en attente" / "Pas de push en attente" instead of a countdown — never a stale countdown
