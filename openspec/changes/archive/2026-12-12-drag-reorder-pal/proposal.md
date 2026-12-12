# Proposal

## Why

Reordering books with the existing ⋮ menu ("Déplacer vers le haut/bas") only moves an item to the ends of its section, one step per menu action. On the complete view (`/pal`), users want to place a book at any position — within its section or in another section — with one gesture. A long-press drag-and-drop gives that direct manipulation, while the existing menus stay as the accessible fallback.

## What Changes

- `/pal` (the complete view) gains touch drag-and-drop on book rows: a 500 ms long-press activates drag mode on a row, a pan moves the row visually, and dropping it reorders it within its section or moves it into another **expanded** section at the hovered position.
- While dragging near the top or bottom edge of the screen, the list auto-scrolls so the book can be placed further away.
- Collapsed sections are NOT drop targets. The ⋮ menus (including "Déplacer vers le haut/bas") are kept unchanged. `/home` is unchanged — drag-and-drop exists only in `/pal`.
- The drop is persisted through the existing local-first pipeline: the PAL year file is rewritten at the drop position (new insert-at-index line edit), shown optimistically, and committed/synced with the existing "reorder"/"move" messages via the WriteScheduler. Date-tag rules on cross-section moves (`started`/`ended`) apply as they do for menu moves.
- New runtime dependencies: `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets` (installed with `npx expo install`; already bundled in Expo Go), used through ng-native's `[gesture]` directive, `<gesture-root>`, and `[workletStyle]`.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `pal-year`: ADDED drag-and-drop requirements for the `/pal` complete view (long-press activation, pan drag, drop within/across sections, edge auto-scroll, collapsed sections not drop targets, /pal-only scope).
- `pal-editing`: ADDED requirement for moving an item to an arbitrary index (within a section or into another section), reusing the existing date-tag rules, optimistic update, and commit messages.

## Impact

- `src/ui/pal-year/` (row drag wiring, drop-target computation, auto-scroll), possibly a shared row/gesture helper under `src/ui/`.
- `src/domain/pal-edit.ts` + `src/domain/workflows/move-item.ts`: insert-at-index move (pure, unit-tested).
- `src/ui/app.ts`: wrap the shell in `<gesture-root>`.
- `package.json`: three new dependencies; Metro restart / dev-build rebuild after install.
- Tests: Node tests for the new line edit and drop-target computation; gesture callbacks driven through `@ng-native/testing`'s `gestureOf` stand-ins; existing per-screen tests must stay green.
