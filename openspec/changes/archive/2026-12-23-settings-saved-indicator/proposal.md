# Proposal

## Why

In the settings view, tapping "Enregistrer" shows the green "Enregistré." confirmation at the
very bottom of the scroll view (after the "À propos" section), far from the sticky save button
at the top. The sync feedback, by contrast, appears directly under the "Sync" button. The save
confirmation should sit right under the "Enregistrer" button, like the sync one.

## What Changes

- `src/ui/settings/settings.ts`: move the `@if (saved())` confirmation block from the end of
  the `<scroll-view>` into the `sticky-header`, directly under the save `<pressable>`; add a
  small `gap` to `.sticky-header` so the confirmation is spaced under the button. No logic
  change: the `saved` signal and `onSave()` are untouched. Add `testID="saved"` to the
  confirmation for symmetry with `testID="last-sync"`.
- `openspec/specs/settings/spec.md`: the "Sticky save button" requirement gains that the save
  confirmation SHALL appear directly under the Enregistrer button (in the sticky header).
- Tests: existing assertions use `getByText('Enregistré.')` (position-independent); add a check
  that the confirmation is inside the header, next to the save button.

## Capabilities

### Modified Capabilities

- `settings`: save confirmation placement (delta in `specs/settings/spec.md`).

## Impact

- `src/ui/settings/settings.ts` (template + one CSS line), `src/ui/settings/settings.test.ts`
  (one assertion), `openspec/specs/settings/spec.md`. `npm test` / lint / typecheck stay green.
