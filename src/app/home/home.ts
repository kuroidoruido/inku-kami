import { Component, computed, inject, input, signal } from '@angular/core';
import { SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import { coversDate, itemsOf, parsePal, PalItem } from '../pal/pal.ts';
import { GitService } from '../services/git.service.ts';
import { greetingAt } from '../services/greeting.ts';

/**
 * Home screen: the greeting, then the current year's PAL (docs/file-format.md §4) —
 * "En cours" (READING) and "À lire" (TO READ) sections (docs/navigation.md §2.4).
 */
@Component({
  imports: [SafeAreaView, ScrollView, Text, View],
  selector: 'app-home',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: 24 }">
        <text class="greeting">{{ line() }}</text>
        @if (reading().length > 0) {
          <text class="section-title">En cours</text>
          @for (item of reading(); track item.origin.file + ':' + item.origin.line) {
            <view class="item">
              <text class="item-title">{{ item.title }}</text>
              <text class="item-meta">{{ meta(item) }}</text>
            </view>
          }
        }
        @if (reading().length > 0 && toRead().length > 0) {
          <view class="divider" testID="pal-divider" />
        }
        @if (toRead().length > 0) {
          <text class="section-title">À lire</text>
          @for (item of toRead(); track item.origin.file + ':' + item.origin.line) {
            <view class="item">
              <text class="item-title">{{ item.title }}</text>
              <text class="item-meta">{{ meta(item) }}</text>
            </view>
          }
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: #f5f5f7; }
    .body { flex: 1; padding: 24px; }
    .greeting { font-size: 28px; font-weight: 700; color: #101014; margin: 16px 0 28px; }
    .section-title { font-size: 18px; font-weight: 700; color: #101014; margin: 16px 0 8px; }
    .divider { height: 1px; background-color: #d4d4d8; margin: 12px 0 0; }
    .item { padding: 8px 0; }
    .item-title { font-size: 16px; color: #101014; }
    .item-meta { font-size: 13px; color: #6b6b70; }
    @media (prefers-color-scheme: dark) {
      .screen { background-color: #101014; }
      .greeting, .section-title, .item-title { color: #ffffff; }
      .item-meta { color: #a0a0a8; }
      .divider { background-color: #3a3a40; }
    }
  `,
})
export class HomeComponent {
  /** Resolved by `usernameResolver` on the /home route (routes.ts). */
  protected readonly username = input.required<string>();

  private readonly git = inject(GitService);

  /** READING items of the current PAL year's file. */
  protected readonly reading = signal<PalItem[]>([]);
  /** TO_READ items of the current PAL year's file. */
  protected readonly toRead = signal<PalItem[]>([]);
  /** `implicitTags.source` from config.json: the source value not worth displaying. */
  private readonly implicitSource = signal<string | null>(null);

  constructor() {
    // The PAL year does not coincide with the calendar year (frontmatter startOfYear/endOfYear,
    // docs/file-format.md §4): among the neighbouring files, use the one whose range covers today,
    // falling back to the calendar-year file when none does.
    const now = new Date();
    const year = now.getFullYear();
    const years = [year - 1, year, year + 1];
    void Promise.all(years.map((y) => this.git.readPal(y))).then((sources) => {
      const pals = sources.map((source, i) => (source ? parsePal(source, `${years[i]}.md`) : null));
      const current = pals.find((pal) => pal && coversDate(pal, now)) ?? pals[1];
      if (!current) return;
      this.reading.set(itemsOf(current, 'READING'));
      this.toRead.set(itemsOf(current, 'TO_READ'));
    });
    void this.git.readImplicitTags().then((tags) => this.implicitSource.set(tags['source'] ?? null));
  }

  /** French typography: narrow no-break space before "!". */
  protected readonly line = computed(() => {
    const name = this.username();
    return `${greetingAt(new Date())}, ${name} !`;
  });

  /**
   * "auteur(s), type, source" — the meta line under a title; empty string when there is
   * none. The source is shown only when it differs from the implicit `source` of
   * config.json's implicitTags.
   */
  protected meta(item: PalItem): string {
    const implicit = this.implicitSource();
    const source = item.source && item.source !== implicit ? item.source : '';
    return [item.authors.join(', '), item.type, source].filter((part) => part).join(', ');
  }
}
