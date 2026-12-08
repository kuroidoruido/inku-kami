import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SafeAreaProvider, SafeAreaView } from '@ng-native/components';
import { NativeStackOutlet } from '@ng-native/router';
import { Keyboard, StatusBar } from '@ng-native/device';
import { filter, map } from 'rxjs';
import { NavigationBarComponent, NavItem } from './navigation-bar/navigation-bar.ts';
import logoBlack from '../../assets/logo_black.png';

/** The bottom navigation bar's entries: one per main screen (routes.ts). */
const NAV_ITEMS: readonly NavItem[] = [
  { path: '/home', title: 'Home', icon: logoBlack },
  { path: '/settings', title: 'Réglages', glyph: '⚙' },
];

/** App shell: a native stack outlet with the navigation bar below it, hidden during onboarding. */
@Component({
  imports: [NativeStackOutlet, NavigationBarComponent, SafeAreaProvider, SafeAreaView],
  selector: 'app-root',
  template: `
    <safe-area-provider>
      <safe-area-view class="screen" [edges]="{ top: 'maximum', bottom: 'off' }">
        <native-stack-outlet />
        @if (showBar()) {
          <app-navigation-bar [items]="navItems" />
        }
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
  private readonly router = inject(Router);
  private readonly keyboard = inject(Keyboard);

  protected readonly navItems = NAV_ITEMS;

  private readonly onOnboarding = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects.startsWith('/init')),
    ),
    // Hidden until the first navigation resolves: router.url is '' at startup, which is
    // not /init, and the bar would flash during the initial redirect.
    { initialValue: true },
  );

  /**
   * The bar shows on the main screens only — not on /init onboarding, and not while the
   * software keyboard is up: as a plain view it leaves no reserved space when hidden, so
   * no black band is left between the content and the keyboard.
   */
  protected readonly showBar = computed(() => !this.onOnboarding() && !this.keyboard.visible());

  // Dark status bar icons in light mode and light ones in dark mode. Unclaimed, Android keeps
  // light icons whatever the scheme. Field initializers run once, at construction.
  private readonly statusBarStyle = this.statusBar.set({ style: 'auto' });
}
