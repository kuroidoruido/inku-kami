# Design

## Decision

Expose the two debounce deadlines from `WriteScheduler` as **signals** (`commitDueAt()`,
`pushDueAt()` — epoch ms or `null`), so the countdowns update on deadline changes even
when the 1 s clock tick does not trigger a render, and render the countdowns in the
"Développeur" section of `/settings` with a UI-side ticking `now` signal. The domain stays
non-reactive (hexagonal layering); reactivity lives in the UI, which is already zoneless
signals.

## Approach

### Domain — `write-scheduler.ts`

- Add readonly signals `commitDueAt = signal<number | null>(null)` and `pushDueAt = signal<number | null>(null)`.
- `record()`: `commitDueAt = Date.now() + COMMIT_DEBOUNCE_MS` (in addition to the existing
  `setTimeout`).
- `commitNow()`: `commitDueAt.set(null)` at entry; `schedulePush()`: `pushDueAt.set(Date.now() + PUSH_DEBOUNCE_MS)`.
- `pushNow()`: `pushDueAt.set(null)` at entry.
- `flush()`: both `.set(null)` (it clears the timers and commits immediately — the
  AppState effect in `app.ts` calls it when the app leaves the foreground, so a lost
  `setTimeout` is harmless by design).
- The signals are public readonly; the UI `computed`s read them, so a deadline change re-renders
  even if the 1 s clock tick does not (regression: plain properties set after the first render
  never showed the push countdown).

### UI — `settings.ts` Développeur section

- `now = signal(Date.now())`; `setInterval(() => now.set(Date.now()), 1000)` started when the
  debug section renders (debug mode on), cleared in `ngOnDestroy`.
- `commitRemaining = computed(() => { const d = scheduler.commitDueAt; return d ? Math.max(0, d - now()) : null; })`
  and same for `pushDueAt`.
- Template, inside the existing `@if (debug())` section under the "Introspecter" pressable:
  `@if (commitRemaining(); as r) { <text class="last-sync" testID="commit-countdown">{{ t('settings.debug.commitIn', { time: formatDuration(r) }) }}</text> }`
  and the same with `testID="push-countdown"` / `settings.debug.pushIn`; when no timer is pending, an `@else` branch shows `settings.debug.noCommitPending` / `noPushPending` (same testIDs) instead of hiding the line.
- `formatDuration(ms)`: `"42 s"` under a minute, else `"2 min 05 s"` — small local helper in the
  component (or shared util if one exists).
- Reuse `.last-sync` muted style for the countdown lines.

### i18n

- `locales/fr.po`: `settings.debug.commitIn` = "Commit dans {time}", `settings.debug.pushIn` =
  "Push dans {time}", plus `noCommitPending` = "Pas de commit en attente" / `noPushPending` =
  "Pas de push en attente"; `locales/en.po`: "Commit in {time}", "Push in {time}", "No pending commit",
  "No pending push". Then
  `npm run i18n`.

## Alternatives considered

- Signals inside the domain scheduler: rejected — the domain layer stays framework-free
  (only `Translate` uses a signal today); the UI computes remaining time from the plain
  timestamps.
- Counting down via the `setTimeout` handles themselves: rejected — a handle carries no deadline;
  storing `dueAt` is what makes the remaining time computable and testable without fake
  timers in the UI.
- Showing the countdowns outside debug mode: rejected by owner — developer-only section.

## Tests

- Domain: `write-scheduler.test.ts` — after `record()`, `commitDueAt ≈ now + 60_000`; after
  `flush()`, both are `null` (fake timers).
- UI: `settings.test.ts` — with debug on, deadlines `.set()` AFTER the first render must show
  the countdowns (regression test for the push countdown never appearing); with no timer, the
  "nothing pending" messages show.
