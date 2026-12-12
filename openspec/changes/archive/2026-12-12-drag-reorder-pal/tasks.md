# Tasks

## 1. Dependencies and gesture infrastructure

- [x] 1.1 Install `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets` via `npx expo install`; restart Metro (note the dev-build rebuild caveat)
- [x] 1.2 Wrap the app shell in `<gesture-root>` (`src/ui/app.ts`) and give the `/pal` `<scroll-view>` its own `Gesture.Native()`
- [x] 1.3 Add a shared row-drag helper under `src/ui/` (pan gesture with `activateAfterLongPress(500)`, `sharedValue` + `[workletStyle]` translation, `scheduleOnRN`/`releaseOnDestroy` handoff, no `this` in callbacks, no z-index change during drag)

## 2. Domain: insert-at-index move

- [x] 2.1 Add pure `moveItemAtIndex(source, lineNo, target, index)` in `src/domain/pal-edit.ts` (generalize `moveItem`), with Node tests in `pal-edit.test.ts`
- [x] 2.2 Extend `MoveItem` (`src/domain/workflows/move-item.ts`) with an index position, keeping the date-tag rules and the `reorder`/`move` commit messages

## 3. /pal drag-and-drop behavior

- [x] 3.1 Attach the drag gesture to book rows of `/pal` only (long-press 500 ms activates; short touch keeps ⋮ menu)
- [x] 3.2 Compute the drop target (expanded section containing the finger's Y + index from row heights) as a pure function with Node tests; collapsed sections are never targets
- [x] 3.3 Implement edge auto-scroll (48 pt zones) via `scrollView.scrollTo` while dragging
- [x] 3.4 On drop: optimistic local update + `MoveItem` at the computed index; revert with an error line on failure

## 4. Tests and verification

- [x] 4.1 Node component tests for the drag (drive `gestureOf(view, 'Pan').callbacks` stand-ins): long-press activation, drop within section, drop across sections, drop on collapsed section snaps back
- [x] 4.2 Run `npm test`, `npm run typecheck`, `npm run lint` — all green
- [x] 4.3 Add a `*.device.ts` smoke test for one real drag on the emulator (`npx vitest --project android`) — passed on device; the APK-name plugin now renames release only, so the debug APK keeps `app-debug.apk` for the runner

## Workflow follow-up

- After implementation: `openspec-verify-change drag-reorder-pal`, then archive.
