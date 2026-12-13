import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { Image, type ImageSource, Pressable, Text, View } from '@ng-native/components';
import { SafeArea } from '@ng-native/device';
import { filter, map } from 'rxjs';

/** One entry of a navigation bar: the route it opens, its label, and its picture. */
export interface NavItem {
  /** Route path, e.g. `/home`. */
  readonly path: string;
  readonly title: string;
  /** A `require()`d image asset, resolved by `<image>`'s `source` input. */
  readonly icon?: ImageSource;
  /** A text glyph, when there is no asset (e.g. '⚙'). */
  readonly glyph?: string;
  /**
   * The glyph's font size in pt, default 22. Some glyphs (e.g. '◔') have smaller font
   * metrics than others (e.g. '⚙'), so a larger size makes them match visually.
   */
  readonly glyphSize?: number;
}

/** The default glyph font size (the `.glyph` CSS rule). */
const DEFAULT_GLYPH_SIZE = 22;

/**
 * A generic bottom navigation bar: one pressable per `items` entry, the active one tinted.
 * Switching tabs replaces the URL, so the back stack does not grow. Height is ours to choose
 * (52 pt here): the native tab bar's height is fixed on Android, this one is not.
 */
@Component({
  imports: [Image, Pressable, Text, View],
  selector: 'app-navigation-bar',
  template: `
    <view class="bar" [style]="barStyle()">
      @for (item of items(); track item.path) {
        <pressable
          accessibilityRole="tab"
          class="item"
          [accessibilityLabel]="item.title"
          [accessibilityState]="{ selected: isActive(item) }"
          (press)="open(item)"
        >
          @if (item.icon) {
            <image class="icon" [source]="item.icon" [style.tintColor]="color(item)" />
          } @else if (item.glyph) {
            <text class="glyph" [style.color]="color(item)" [style.fontSize]="item.glyphSize ?? defaultGlyphSize">{{ item.glyph }}</text>
          }
          <text class="label" [style.color]="color(item)">{{ item.title }}</text>
        </pressable>
      }
    </view>
  `,
  styles: `
    :host { flex-direction: row; align-self: stretch; }
    .bar {
      flex: 1;
      flex-direction: row;
      padding-top: var(--size--half);
      border-top: 0.5px solid var(--color--border-strong);
      background-color: var(--color--navbar-bg);
    }
    .item { flex: 1; align-items: center; justify-content: center; gap: 2px; }
    .icon { width: 24px; height: 24px; }
    /* Fixed line-height: every glyph box is 28pt high whatever its font-size, so icons align. */
    .glyph { font-size: 22px; line-height: 28px; text-align: center; }
    .label { font-size: 12px; font-weight: 600; }
  `,
})
export class NavigationBarComponent {
  private readonly router = inject(Router);
  private readonly safeArea = inject(SafeArea);

  readonly items = input.required<readonly NavItem[]>();

  protected readonly defaultGlyphSize = DEFAULT_GLYPH_SIZE;

  /**
   * The bar sits above the system navigation bar: the shell's safe-area-view no longer insets
   * its bottom edge (the window already resizes for the keyboard), so the bar pads itself.
   */
  protected readonly barStyle = computed(() => ({ paddingBottom: this.safeArea.insets().bottom }));

  /** Current URL, as a signal (zoneless: router events are the only updates). */
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected isActive(item: NavItem): boolean {
    const url = this.url();
    return url === item.path || url.startsWith(`${item.path}/`);
  }

  /** The tab's tint as a theme token: a bound declaration reads a var() as its whole value. */
  protected color(item: NavItem): string {
    return this.isActive(item) ? 'var(--color--primary)' : 'var(--color--muted-icon)';
  }

  protected open(item: NavItem): void {
    void this.router.navigateByUrl(item.path, { replaceUrl: true });
  }
}
