import { Component, inject } from '@angular/core';
import { SafeAreaProvider, SafeAreaView } from '@ng-native/components';
import { NativeStackOutlet } from '@ng-native/router';
import { StatusBar } from '@ng-native/device';

/** App shell: a native stack outlet; the initial route picks /init or /home (routes.ts). */
@Component({
  imports: [NativeStackOutlet, SafeAreaProvider, SafeAreaView],
  selector: 'app-root',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen">
        <native-stack-outlet />
      </safe-area-view>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: #f5f5f7;
    }
    @media (prefers-color-scheme: dark) {
      .screen {
        background-color: #101014;
      }
    }
  `,
})
export class App {
  private readonly statusBar = inject(StatusBar);

  // Dark status bar icons in light mode and light ones in dark mode. Unclaimed, Android keeps
  // light icons whatever the scheme. Field initializers run once, at construction.
  private readonly statusBarStyle = this.statusBar.set({ style: 'auto' });
}
