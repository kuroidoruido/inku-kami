import type { DestroyRef } from '@angular/core';
import type { GestureSpec } from '@ng-native/components/gestures';
import { releaseOnDestroy, sharedValue, type WorkletStyleSpec, workletStyle } from '@ng-native/components/reanimated';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import type { ReadStatus } from '../domain/pal.ts';

/** Long-press duration (ms) that activates drag mode on a /pal book row. */
export const LONG_PRESS_MS = 500;
/** Height (pt) of the top/bottom screen edge zones that auto-scroll the list while dragging. */
export const EDGE_SCROLL_ZONE = 48;
/** Auto-scroll step (pt) per interval while the finger rests in an edge zone. */
export const SCROLL_STEP = 24;
/** Auto-scroll interval (ms). */
export const SCROLL_INTERVAL_MS = 100;

/** Where a drop lands: the target section and the index in its list (0 = first). */
export interface DropTarget {
  readonly status: ReadStatus;
  readonly index: number;
}

/** One section's geometry, in scroll-content coordinates (y of the content view). */
export interface SectionGeometry {
  readonly status: ReadStatus;
  readonly expanded: boolean;
  /** Content-y of the section's top (its header). */
  readonly top: number;
  /** Content-y just past the section's last row. */
  readonly bottom: number;
  /** Content-y of each item row's top, in display order. */
  readonly itemTops: readonly number[];
}

/**
 * The drop target of a finger at `contentY` (scroll-content coordinates): the EXPANDED section
 * whose [top, bottom) contains it, and the index of the first row whose top is past the finger —
 * over the header of an expanded section, that is index 0 (top of the section). Collapsed
 * sections are never targets; a finger outside every expanded section returns null (snap back).
 * Pure.
 */
export function dropTargetAt(sections: readonly SectionGeometry[], contentY: number): DropTarget | null {
  for (const s of sections) {
    if (!s.expanded || contentY < s.top || contentY >= s.bottom) continue;
    let index = 0;
    for (const rowTop of s.itemTops) if (contentY >= rowTop) index++;
    return { status: s.status, index: Math.min(index, s.itemTops.length) };
  }
  return null;
}

/** What a dragged row reports: drag start, moves with the finger (window-y + translation), and the drop. */
export interface RowDragHandlers {
  onDragStart(): void;
  onDragMove(absoluteY: number, translationY: number): void;
  onDragEnd(absoluteY: number, translationY: number): void;
}

/** One row's drag wiring: the pan gesture, the shared translation, and its worklet style. */
export interface RowDrag {
  /** The row's current vertical translation (pt), read by the worklet style. */
  readonly offset: ReturnType<typeof sharedValue<number>>;
  /** The pan gesture to bind with `[gesture]`. Activates after a LONG_PRESS_MS long-press. */
  readonly pan: ReturnType<typeof Gesture.Pan>;
  /** The style to bind with `[workletStyle]`: the row follows the finger. */
  readonly slide: WorkletStyleSpec;
}

/**
 * Build one row's drag wiring (ng-native gestures doc): a pan that activates only after a
 * LONG_PRESS_MS long-press — before that it fails and the scroll view scrolls normally —
 * driving the row's `translateY` through a shared value at the display rate, and reporting
 * start/move/end back on the JS thread via `scheduleOnRN`. The worklet callbacks capture only
 * locals (never `this`), and the RN-called functions go through `releaseOnDestroy` so the
 * worklet runtime holds no reference to the component after destroy. The lifted look comes from
 * the transform only — never a z-index change from a gesture callback (it cancels the
 * recognizer on iOS).
 */
export function makeRowDrag(handlers: RowDragHandlers, destroyRef?: DestroyRef, external?: GestureSpec): RowDrag {
  const offset = sharedValue(0);
  const start = releaseOnDestroy(() => handlers.onDragStart(), destroyRef);
  const move = releaseOnDestroy((y: number, t: number) => handlers.onDragMove(y, t), destroyRef);
  const end = releaseOnDestroy((y: number, t: number) => handlers.onDragEnd(y, t), destroyRef);
  let pan = Gesture.Pan().activateAfterLongPress(LONG_PRESS_MS);
  if (external) pan = pan.blocksExternalGesture(external as never);
  pan = pan
    .onStart(() => {
      'worklet';
      scheduleOnRN(start);
    })
    .onUpdate((event) => {
      'worklet';
      offset.value = event.translationY;
      scheduleOnRN(move, event.absoluteY ?? 0, event.translationY ?? 0);
    })
    .onEnd((event) => {
      'worklet';
      offset.value = 0;
      // The end event may carry no absoluteY: pass the translation along, the JS side
      // computes the drop from the last known position, not from this event alone.
      scheduleOnRN(end, event.absoluteY ?? 0, event.translationY ?? 0);
    });
  const slide = workletStyle([offset], (v) => {
    'worklet';
    return { transform: [{ translateY: v.value }] };
  });
  return { offset, pan, slide };
}
