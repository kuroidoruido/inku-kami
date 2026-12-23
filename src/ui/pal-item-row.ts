import { Component, inject, input, output } from '@angular/core';
import { Pressable, Text, View } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../domain/i18n/translate.ts';
import type { PalItem } from '../domain/pal.ts';
import type { TextRange } from '../domain/search.ts';

/**
 * One PAL book row — the single shared element instead of the copy-pasted markup in the
 * home's "En cours"/"À lire" sections and the full-year /pal view: the left color bar
 * (colors.type), the title, the meta line, the optional dates line, and the ⋮ actions
 * button. The parent computes the meta line (palMetaLine), the bar color (itemBarColor)
 * and the dates line, and handles the (actions) output (openMenu). Row styles come from
 * styles/pal-sections.css, included here like any shared stylesheet (repo-fields pattern).
 */
@Component({
  selector: 'app-pal-item-row',
  imports: [Pressable, Text, View],
  styleUrls: ['styles/pal-sections.css'],
  template: `
    <view class="item item-row">
      <view class="item-bar" testID="item-bar" [style]="{ backgroundColor: barColor() ?? 'transparent' }" />
      <view class="item-body">
        <text class="item-title">
          @if (titleMatch(); as m) {
            {{ item().title.slice(0, m.start) }}<text class="match" testID="title-match" [style.fontWeight]="700">{{ item().title.slice(m.start, m.start + m.length) }}</text>{{ item().title.slice(m.start + m.length) }}
          } @else {
            {{ item().title }}
          }
        </text>
        <text class="item-meta">
          @if (metaMatch(); as m) {
            {{ meta().slice(0, m.start) }}<text class="match" testID="meta-match" [style.fontWeight]="700">{{ meta().slice(m.start, m.start + m.length) }}</text>{{ meta().slice(m.start + m.length) }}
          } @else {
            {{ meta() }}
          }
        </text>
        @if (dates()) {
          <text class="item-dates">{{ dates() }}</text>
        }
      </view>
      @if (withActions()) {
        <pressable
          accessibilityRole="button"
          class="item-actions"
          [accessibilityLabel]="t('pal.row.actionsLabel', { title: item().title })"
          (press)="actions.emit(item())"
        >
          <text class="dots">⋮</text>
        </pressable>
      }
    </view>
  `,
})
export class PalItemRowComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The book shown in the row. */
  readonly item = input.required<PalItem>();
  /** The meta line under the title ("auteurs, type, source" — palMetaLine). */
  readonly meta = input.required<string>();
  /** The left bar's color (itemBarColor), null = transparent bar. */
  readonly barColor = input<string | null>(null);
  /** The optional "yyyy-MM-dd -> yyyy-MM-dd" line, shown only when non-empty. */
  readonly dates = input('');
  /** The ⋮ button: emits the row's item. */
  readonly actions = output<PalItem>();
  /** false to hide the ⋮ actions button (the /search results). */
  readonly withActions = input(true);
  /** Optional matched range in the title, rendered bold (search highlight). */
  readonly titleMatch = input<TextRange | null>(null);
  /** Optional matched range in the meta line, rendered bold (search highlight). */
  readonly metaMatch = input<TextRange | null>(null);
}
