import { computed, type Signal } from '@angular/core';
import type { Keyboard } from '@ng-native/device';

/**
 * The screen style of a form screen's <safe-area-view> while the keyboard is up: pad the
 * page's bottom by the keyboard height plus the window's top offset (status bar) — measured
 * on device, this lands the page's bottom exactly on the keyboard's top edge. Expo Go pans
 * the window rather than resizing it, so without the padding the scroll view keeps the full
 * window height and its content "fits" — nothing scrolls and the focused field ends up under
 * the keyboard. Padding (not a height bound) keeps the view's own background painted over
 * the whole window, so no black band appears behind the keyboard.
 */
export function keyboardScreenPadding(keyboard: Keyboard): Signal<{ paddingBottom: number }> {
  return computed(() => ({
    paddingBottom: keyboard.visible() ? keyboard.height() + keyboard.windowTop : 0,
  }));
}
