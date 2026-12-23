# Tasks

- [x] 1.1 Move the `@if (saved())` confirmation block in `src/ui/settings/settings.ts` from
      the end of `<scroll-view>` into the `sticky-header`, directly under the "Enregistrer"
      `<pressable>`; add `testID="saved"` to it
- [x] 1.2 Add a small `gap` to the `.sticky-header` style so the confirmation is spaced under the
      button (reuse the existing `.saved` green style)
- [x] 1.3 Extend `src/ui/settings/settings.test.ts` with an assertion that the confirmation
      (testID `saved`) appears under the save button after a successful save
- [x] 1.4 Run `npm test`, `npm run typecheck`, `npm run lint` — all green
