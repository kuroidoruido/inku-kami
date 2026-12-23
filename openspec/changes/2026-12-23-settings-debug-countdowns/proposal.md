# Proposal

## Why

The write scheduler commits 20 s after the last write action and pushes ("sync") 60 s after
the last commit, both debounced (`write-scheduler.ts`). There is currently no visibility into
those pending timers: a developer in the "Développeur" section of Settings cannot see how
long before the next automatic commit / sync. Showing the two countdowns makes the local-first
write pipeline observable.

## What Changes

- `src/domain/workflows/write-scheduler.ts`: track the deadlines of the two debounce timers
  (`commitDueAt`, `pushDueAt`, epoch ms or `null`), set in `record()` / `schedulePush()`,
  cleared in `commitNow()` / `pushNow()` / `flush()`, and exposed via readonly getters next to
  `pendingCount`. Domain stays non-reactive; no signal in the domain.
- `src/ui/settings/settings.ts`: in the "Développeur" section (debug mode only), add two lines
  under the "Introspecter" button — "Commit dans X s" and "Push dans X s" — visible only while
  the corresponding timer is pending. A `now = signal(Date.now())` ticking every second
  (setInterval, cleared on destroy) drives a `computed()` for each remaining time; formatting
  reuses the existing date/format helpers' style (mm:ss under a minute, else m min s s).
- i18n: new keys `settings.debug.commitIn` / `settings.debug.pushIn` in `locales/fr.po` and
  `locales/en.po`, then `npm run i18n` to regenerate the TS catalogs.
- `openspec/specs/settings/spec.md`: the "À propos de and debug toggle" requirement gains the
  two countdown indicators in the Développeur section.

## Semantics

- "Commit dans X s" = remaining time of the 20 s debounce while write actions are pending.
- "Push dans X s" = remaining time of the 60 s push debounce after the last commit (the debounced push runs a full sync: pull --rebase + push).
- When no timer is active, a "nothing pending" message shows instead of the countdown ("Pas de commit en attente" / "Pas de push en attente"). When the app leaves the foreground, `flush()`
  (app.ts) clears both timers and commits immediately — the countdowns are a foreground-only
  indicator; `flush()` nulls the deadlines so no stale countdown is ever shown.

## Capabilities

### Modified Capabilities

- `settings`: Développeur section gains commit/sync countdowns (delta in `specs/settings/spec.md`).
- `git-sync` (write scheduler): exposes debounce deadlines (delta would live in
  `specs/git-sync/spec.md` if needed; the settings delta references it).

## Impact

- `src/domain/workflows/write-scheduler.ts` (+ its test), `src/ui/settings/settings.ts` (+
  test), `locales/fr.po`, `locales/en.po`, generated i18n catalogs. `npm test` / lint /
  typecheck stay green.
