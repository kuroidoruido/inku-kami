import { Component } from '@angular/core';
import { NativeTab, NativeTabsOutlet } from '@ng-native/router';

/**
 * Bottom navigation bar: a native tab bar (UITabBarController on iOS, bottom navigation on
 * Android) with one tab per main screen. Each `<native-tab path>` selects the child route of
 * the same name (routes.ts). Onboarding screens (/init…) are outside this route, so they
 * show no bar.
 */
@Component({
  imports: [NativeTab, NativeTabsOutlet],
  selector: 'app-tabs',
  template: `
    <native-tabs-outlet [respectsKeyboard]="true">
      <native-tab path="home" title="Home" sfSymbol="house.fill" drawable="ic_inku_kami" />
      <native-tab path="settings" title="Réglages" sfSymbol="gearshape.fill" drawable="ic_settings" />
    </native-tabs-outlet>
  `,
  styles: `
    :host { flex: 1; }
  `,
})
export class TabsComponent {}
