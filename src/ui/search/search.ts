import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { SafeAreaView, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import type { PalItem } from '../../domain/pal.ts';
import { searchItems, type TextRange } from '../../domain/search.ts';
import { LoadHome } from '../../domain/workflows/load-home.ts';
import { LoadSearch } from '../../domain/workflows/load-search.ts';
import { SCROLL_END_PADDING } from '../layout.ts';
import { PalDataStore } from '../pal-data.ts';
import { PalItemRowComponent } from '../pal-item-row.ts';
import { itemBarColor, palDatesLine, palMetaLine } from '../pal-meta.ts';

/**
 * The /search screen (openspec/changes/2026-12-13-search-view): a text field at the top, grey
 * hint examples under it, and — while the field is empty — the centered "Aucun livre à afficher".
 * As soon as a character is typed, the query runs over ALL year files' books (title match, or
 * tag match when the query is one tag marker) and the results are listed like the /pal complete
 * view (without the ⋮ button), with "N livre(s) trouvé(s)" between the field and the rows and the
 * matched text in bold.
 */
@Component({
  imports: [PalItemRowComponent, SafeAreaView, ScrollView, Text, TextInput, View],
  selector: 'app-search',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }">
        <text class="title">{{ t('search.title') }}</text>
        <text-input
          class="search-field"
          testID="search-field"
          [placeholder]="t('search.placeholder')"
          [accessibilityLabel]="t('search.fieldLabel')"
          [value]="query()"
          (changeText)="query.set($event)"
        />
        <view class="hints">
          <text class="hint">{{ t('search.hint.title') }}</text>
          <text class="hint">{{ t('search.hint.type') }}</text>
          <text class="hint">{{ t('search.hint.boughtState') }}</text>
          <text class="hint">{{ t('search.hint.author') }}</text>
          <text class="hint">{{ t('search.hint.ended') }}</text>
        </view>
        @if (query().trim() === '') {
          <text class="empty" testID="search-empty">{{ t('search.empty') }}</text>
        } @else {
          <text class="count" testID="search-count">{{ t('search.results', { count: rows().length }) }}</text>
          @for (row of rows(); track row.result.item.origin.file + ':' + row.result.item.origin.line) {
            <app-pal-item-row
              [item]="row.result.item"
              [meta]="row.meta"
              [metaMatch]="row.metaMatch"
              [titleMatch]="row.result.titleMatch ?? null"
              [dates]="row.dates"
              [barColor]="row.barColor"
              [withActions]="false"
            />
          }
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .title { font-size: 28px; font-weight: 700; color: var(--color--text); margin: var(--size--1) 0 16px; }
    .search-field {
      font-size: 16px; color: var(--color--text); padding: 10px 12px;
      background-color: var(--color--surface); border: 1px solid var(--color--border-strong); border-radius: 10px;
    }
    .hints { gap: 4px; margin-top: 12px; }
    .hint { font-size: 13px; color: var(--color--text-muted); }
    .empty { align-self: center; margin-top: 48px; font-size: 16px; color: var(--color--text-muted); }
    .count { font-size: 15px; font-weight: 600; color: var(--color--text); margin: 16px 0 8px; }
  `,
})
export class SearchComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  private readonly loadSearch = inject(LoadSearch);
  private readonly loadHome = inject(LoadHome);
  private readonly palData = inject(PalDataStore);
  /** Template alias for the shared scroll end padding. */
  protected readonly SCROLL_END_PADDING = SCROLL_END_PADDING;

  /** Resolved by `searchItemsResolver` on the /search route: every book of every year file. */
  protected readonly items = input.required<readonly PalItem[]>();

  /** The all-years items — starts as the resolved list, reloaded after any store sync. */
  private readonly all = signal<readonly PalItem[] | null>(null);
  /** The current query. */
  protected readonly query = signal('');

  /** `colors.type` for the rows' left bars, and the implicit source for the meta line. */
  private readonly typeColors = signal<Record<string, string>>({});
  private readonly implicitSource = signal<string | null>(null);

  constructor() {
    // Seed with the resolved input once available (as current-pal.ts / stats.ts do).
    effect(() => {
      if (!this.all()) this.all.set(this.items());
    });
    void this.loadHome.colors().then((c) => this.typeColors.set(c.type ?? {}));
    void this.loadHome.implicitTags().then((t) => this.implicitSource.set(t.source ?? null));
    // Reactive refresh: after any write/sync the store reloads — recompute the all-years list.
    effect(() => {
      if (!this.palData.data()) return;
      void this.loadSearch.allItems().then((items) => this.all.set(items));
    });
  }

  /** The search results over the all-years items, mapped to row view models (meta + tag + dates). */
  protected readonly rows = computed(() => {
    const implicit = this.implicitSource();
    const colors = this.typeColors();
    return searchItems(this.all() ?? [], this.query()).map((result) => {
      // The matched tag's VALUE is appended to the meta line after a comma, bold (no tag markers).
      const base = palMetaLine(result.item, implicit);
      let meta = base;
      let metaMatch: TextRange | null = null;
      if (result.tagMatch) {
        meta = base ? `${base}, ${result.tagMatch.value}` : result.tagMatch.value;
        metaMatch = { start: meta.length - result.tagMatch.value.length, length: result.tagMatch.value.length };
      }
      return { result, meta, metaMatch, dates: palDatesLine(result.item), barColor: itemBarColor(result.item, colors) };
    });
  });
}
