import { Component, input } from '@angular/core';
import { View } from '@ng-native/components';

/**
 * A horizontal divider line between sections (home, /pal, /settings, /debug) — the single
 * shared element instead of a `<view class="divider">` plus a per-screen CSS rule. The
 * optional `testID` passes through to the native view.
 */
@Component({
  selector: 'app-divider',
  imports: [View],
  template: `<view class="divider" [testID]="testID()" />`,
  styles: `
    .divider { height: 1px; background-color: var(--color--border); margin: 12px 0 0; }
  `,
})
export class DividerComponent {
  readonly testID = input<string | undefined>(undefined);
}
