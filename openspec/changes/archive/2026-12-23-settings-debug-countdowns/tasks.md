# Tasks

- [x] 1.1 `src/domain/workflows/write-scheduler.ts`: track and expose `commitDueAt` /
      `pushDueAt` (set in `record()` / `schedulePush()`, cleared in `commitNow()` / `pushNow()` /
      `flush()`), readonly getters next to `pendingCount`
- [x] 1.2 Domain test (`write-scheduler.test.ts`): deadline set after `record()`, both
      `null` after `flush()` (fake timers)
- [x] 1.3 `src/ui/settings/settings.ts`: ticking `now` signal (1 s interval, cleared on
      destroy) + `computed` remaining times; two countdown lines in the Développeur section with
      `testID="commit-countdown"` / `testID="push-countdown"`, muted `.last-sync` style,
      `formatDuration` helper ("42 s" / "2 min 05 s")
- [x] 1.4 i18n: `settings.debug.commitIn` / `settings.debug.pushIn` in `locales/fr.po` and
      `locales/en.po`, then `npm run i18n` to regenerate the TS catalogs
- [x] 1.5 UI test (`settings.test.ts`): with debug on and a recorded action, the countdown
      shows; after flush, both indicators are absent
- [x] 1.6 Run `npm test`, `npm run typecheck`, `npm run lint` — all green
- [x] 1.7 Owner follow-up: when no commit/push timer is pending, show "Pas de commit en
      attente" / "Pas de push en attente" (same testIDs) instead of hiding the lines; new i18n
      keys `settings.debug.noCommitPending` / `noPushPending`; spec scenario updated; tests updated
- [x] 1.8 Regression fix (owner test: push happened but no push countdown ever shown): deadlines
      are now signals in `WriteScheduler` (`commitDueAt`/`pushDueAt`), so the UI updates on deadline
      changes without relying on the 1 s clock tick; regression test sets deadlines after first render
- [x] 1.9 Owner follow-up: commit debounce 60 s → 20 s, push debounce 180 s → 60 s (constants,
      comments, domain/UI tests, git-sync spec, docs/navigation.md, change artifacts)
