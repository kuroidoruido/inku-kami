import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SafeAreaProvider, SafeAreaView } from '@ng-native/components';
import { GestureRoot } from '@ng-native/components/gestures';
import { AppState, Keyboard, StatusBar } from '@ng-native/device';
import { NativeStackOutlet } from '@ng-native/router';
import { filter, map } from 'rxjs';
import logoBlack from '../../assets/logo_black.png';
import { type MessageKey, Translate, type TranslateParams } from '../domain/i18n/translate.ts';
import { ApplyStoredLocale } from '../domain/workflows/apply-stored-locale.ts';
import { WriteScheduler } from '../domain/workflows/write-scheduler.ts';
import { type NavItem, NavigationBarComponent } from './navigation-bar/navigation-bar.ts';

/** The bottom navigation bar's entry paths, in order, one per main screen (routes.ts). */
const NAV_PATHS = [
  { path: '/home', key: 'nav.home', icon: logoBlack },
  { path: '/stats', key: 'nav.stats', glyph: '◔', glyphSize: 28 },
  { path: '/settings', key: 'nav.settings', glyph: '⚙' },
] as const;

/** App shell: a native stack outlet with the navigation bar below it, hidden during onboarding. */
@Component({
  imports: [GestureRoot, NativeStackOutlet, NavigationBarComponent, SafeAreaProvider, SafeAreaView],
  selector: 'app-root',
  template: `
    <safe-area-provider>
      <gesture-root class="gesture-root">
        <safe-area-view class="screen" [edges]="{ top: 'maximum', bottom: 'off' }">
          <native-stack-outlet />
          @if (showBar()) {
            <app-navigation-bar [items]="navItems" />
          }
        </safe-area-view>
      </gesture-root>
    </safe-area-provider>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .gesture-root {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: var(--color--bg);
    }
  `,
})
export class App {
  private readonly statusBar = inject(StatusBar);
  private readonly router = inject(Router);
  private readonly keyboard = inject(Keyboard);
  private readonly appState = inject(AppState);
  private readonly scheduler = inject(WriteScheduler);
  private readonly applyStoredLocale = inject(ApplyStoredLocale);

  /**
   * Apply the language stored in config.json's `language` field once at startup (fire and
   * forget): 'system'/absent keeps the phone-language default already set by Translate.
   */
  private readonly bootLocale = void this.applyStoredLocale.run();

  /**
   * When the app leaves the foreground — hidden, closed, device asleep — flush the pending
   * writes: commit NOW (debounce ignored), then try to push once. If the push fails
   * (network), the commits stay local and the next flush/startup retries: no change is lost
   * to the network. Fire and forget.
   */
  private readonly flushOnHide = effect(() => {
    if (this.appState.current() !== 'active') {
      void this.scheduler.flush();
    }
  });

  private readonly i18n = inject(Translate);
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The bottom navigation bar's entries: one per main screen (routes.ts), titles translated. */
  protected readonly navItems: readonly NavItem[] = NAV_PATHS.map((n) => ({
    path: n.path,
    title: this.t(n.key as MessageKey),
    ...('icon' in n ? { icon: n.icon } : { glyph: n.glyph as string, ...('glyphSize' in n ? { glyphSize: n.glyphSize } : {}) }),
  }));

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
