import { Component } from '@angular/core';
import { View } from '@ng-native/components';
import { NativeGesture } from '@ng-native/components/gestures';
import { sharedValue, WorkletStyle, workletStyle } from '@ng-native/components/reanimated';
import { render, screen } from '@ng-native/testing/device';
import { Gesture } from 'react-native-gesture-handler';
import { expect, it } from 'vitest';

/**
 * Runs inside the app on a real device (`npx vitest --project android`): the drag wiring of
 * /pal (a long-press pan driving a worklet-styled translation) must mount and build in the real
 * bundle, where the worklets Babel plugin has compiled the gesture callbacks.
 */
@Component({
  imports: [View, NativeGesture, WorkletStyle],
  selector: 'app-drag-smoke',
  template: '<view testID="drag-box" [gesture]="pan" [workletStyle]="slide" />',
})
class DragSmoke {
  private readonly offset = sharedValue(0);
  protected readonly slide = workletStyle([this.offset], (v) => {
    'worklet';
    return { transform: [{ translateY: v.value }] };
  });
  protected readonly pan: ReturnType<typeof Gesture.Pan>;

  constructor() {
    // Captured into a local before the worklet is built: a worklet must not close over `this`.
    const offset = this.offset;
    this.pan = Gesture.Pan()
      .activateAfterLongPress(500)
      .onUpdate((event) => {
        'worklet';
        offset.value = event.translationY;
      });
  }
}

it('mounts a long-press pan with a worklet style on a real device', async () => {
  await render(DragSmoke);
  expect(screen.getByTestId('drag-box')).toBeTruthy();
});
