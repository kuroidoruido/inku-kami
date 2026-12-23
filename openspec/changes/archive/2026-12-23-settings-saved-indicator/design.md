# Design

## Decision

The save confirmation ("Enregistré.") moves into the `sticky-header`, directly under the
"Enregistrer" `<pressable>`, mirroring how the repo section renders its sync feedback
(`last-sync` / `syncResult` / errors) directly under the "Sync" button
(`src/ui/settings/settings.ts:86-98`).

## Approach

- Template only: delete the `@if (saved())` block at the end of `<scroll-view>`
  (`settings.ts:130-132`) and re-insert it in the `sticky-header` right after the save
  pressable, with `testID="saved"`.
- Style: add `gap: var(--size--half)` (or a small fixed gap) to `.sticky-header` so the
  confirmation is spaced under the button; reuse the existing `.saved` class (green, 13px).
  The header keeps its `padding: 12px 24px 0`.
- No change to `saved` signal, `onSave()`, or any domain code.

## Alternatives considered

- Keeping the confirmation at the bottom of the scroll view: rejected by owner — too far
  from the button that triggered it.
- Rendering it inside the button itself: rejected — the button label already switches to
  "Enregistrement…" while busy; a separate line under the button is clearer and matches Sync.

## Tests

- Existing `getByText('Enregistré.')` assertions (`settings.test.ts:20,238`) are
  position-independent and keep passing.
- Add one assertion that the confirmation appears under the save button (e.g. query
  `testID="saved"` after pressing Enregistrer).
