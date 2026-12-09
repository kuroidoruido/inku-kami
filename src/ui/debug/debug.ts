import { Component, input } from '@angular/core';
import { SafeAreaView, ScrollView, Text } from '@ng-native/components';
import type { IntrospectResult } from '../../domain/workflows/introspect.ts';

/**
 * The debug view (`/debug`, reached from the Settings' debug section when debug mode is on):
 * the raw `tree`-like listing of the directory the app works in inside the repo (the
 * connection's rootPath), one line per entry. A normal tab route, so the navigation bar
 * stays visible (docs/navigation.md §2.4).
 */
@Component({
  imports: [SafeAreaView, ScrollView, Text],
  selector: 'app-debug',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body">
        <text class="title">Dépôt : {{ tree().root }}</text>
        @for (line of tree().lines; track $index) {
          <text class="tree-line">{{ line }}</text>
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: var(--size--1); }
    .tree-line { font-size: 14px; color: var(--color--text); }
  `,
})
export class DebugComponent {
  /** Resolved by `debugTreeResolver` on the /debug route (routes.ts). */
  protected readonly tree = input.required<IntrospectResult>();
}
