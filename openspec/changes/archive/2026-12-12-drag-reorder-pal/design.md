# Design

## Context

`/pal` renders its sections in a `<scroll-view>` with all rows mounted (`src/ui/pal-year/pal-year.ts`), so every row can carry a gesture. The ng-native-recommended method for touch drag-and-drop is react-native-gesture-handler's `Gesture` API attached with the `[gesture]` directive (`@ng-native/components/gestures`), visual drag feedback through `sharedValue` + `[workletStyle]` (`@ng-native/components/reanimated`), and the app wrapped once in `<gesture-root>`. See proposal.md — Why.

## Goals / Non-Goals

- **Goals**: long-press (500 ms) drag of a book row in `/pal`, visual follow, drop at an arbitrary index within or across expanded sections, edge auto-scroll, optimistic update + existing commit pipeline.
- **Non-Goals**: drag on `/home`; removing the ⋮ menus; dropping into collapsed sections; desktop file drag-and-drop (the `@ng-native/components` drag-and-drop components are macOS/Linux/iPad-only and stay unused); changing the PAL file format.

## Decisions

- **Gesture**: `Gesture.Pan().activateAfterLongPress(500)` on each row, giving the long-press gate for free: before 500 ms the pan fails and the scroll view scrolls normally; after, the pan activates and blocks the scroll. The `<scroll-view>` gets its own `Gesture.Native()` and the row pan uses `blocksExternalGesture` so the drag wins once active. _Alternative_: composing `Gesture.LongPress()` + `Gesture.Pan()` with `requireToFail` — more moving parts for the same result; activateAfterLongPress is the single-gesture form.
- **Visual drag**: a `sharedValue` for the row's `translateY`, applied via `[workletStyle]`, updated from the pan's `onUpdate` worklet — 60 fps without crossing to the JS thread per frame. Per the ng-native gestures doc, the lifted look must NOT come from a `z-index` change inside gesture callbacks (it cancels the recognizer on iOS); use transform/opacity/shadow only, with stacking order fixed before the drag starts.
- **JS-thread handoff**: gesture callbacks are worklets and must not close over `this`. Position updates that touch Angular signals (drag state, hovered index, auto-scroll) go through `scheduleOnRN` with a function wrapped in `releaseOnDestroy` (`@ng-native/components/reanimated`), per the doc's leak warning.
- **Drop-target computation**: each section container measures itself with `(layout)`; on drop, the target section is the expanded section whose bounds contain the finger's `absoluteY`, and the index is computed from the row heights within it. Collapsed sections are excluded by construction. Pure function, unit-tested in Node.
- **Auto-scroll**: while dragging, if `absoluteY` is within 48 pt of the screen top/bottom and the list can scroll further, call `scrollView.scrollTo({ y, animated: false })` on an interval; stop on finger leaving the zone, reaching the end, or drop. `ScrollView.scrollTo` is the documented method (`scroll-view.d.ts`).
- **Persistence**: new pure `moveItemAtIndex(source, lineNo, target, index)` in `src/domain/pal-edit.ts` (generalizing `moveItem`'s top/bottom), called by `MoveItem` with the date-tag rules unchanged; commit messages reuse `reorderCommitMessage`/`moveCommitMessage`. Optimistic local update reuses the `applyLocalMove` pattern.
- **Dependencies**: `npx expo install react-native-gesture-handler react-native-reanimated react-native-worklets` (already in Expo Go; a dev build needs a rebuild, Metro must be restarted after install per the doc).
- **Tests**: Node tests for `moveItemAtIndex` and the drop-target computation; component tests drive the gesture callbacks via `@ng-native/testing`'s `gestureOf(view, 'Pan').callbacks` stand-ins.

## Risks / Trade-offs

- [Risk] Worklet/gesture behavior differs between the Node stand-in and a real device (e.g. the z-index cancellation). → Mitigation: a `*.device.ts` smoke test on the emulator for one drag; Node tests cover the pure logic.
- [Risk] Long-press 500 ms may feel long/short in practice. → Mitigation: constant in one place, adjustable after on-device use (user explicitly wants to try it).
- [Risk] Auto-scroll while the dragged row is under the finger can feel jittery. → Mitigation: scroll in fixed steps on an interval, stop at list bounds.

## Migration Plan

None — additive feature behind the existing `/pal` screen; no data migration. Rollback = removing the `[gesture]` wiring; the file format and commit messages are unchanged.

## Open Questions

- Exact long-press duration (500 ms chosen, to be validated on device) and edge auto-scroll zone height (48 pt chosen).
