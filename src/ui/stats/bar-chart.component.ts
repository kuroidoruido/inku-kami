import { Component, computed, inject, input } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { COLOR_PALETTE } from '../../domain/colors.ts';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { type BarGroup, barHeightPct, maxBarCount } from './bar-chart.ts';

/** Finished-bar color: the blue at the bottom-left of the Settings color picker (2nd row, 1st). */
export const READ_COLOR = COLOR_PALETTE[6]; // #4363d8
/** Abandoned-bar color: the red at the first position of the first row of the picker. */
export const ABANDONED_COLOR = COLOR_PALETTE[0]; // #e6194b

/** Fixed pixel width of one bar (the rotated count above frees the width, bars stay slim). */
const BAR_WIDTH = 14;
/** Fixed height of the chart area the bars grow into (percentages resolve against it). */
const CHART_HEIGHT = 160;
/** Fixed height of the count zone above the bars — sized so a rotated 3-digit number fits. */
const COUNTS_HEIGHT = 44;
/**
 * Fixed width of the count label's layout box: wide enough for a 3-digit number at 13 px so
 * numberOfLines=1 does not ellipsize it ("…"); the box is centered over the 14 px bar and only
 * the rotated RENDER is visible, so the horizontal overflow is never seen.
 */
const COUNT_WIDTH = 40;
/** Estimated width of one label character at 13 px (month initial ≈ 8 px, year "2025" ≈ 32 px). */
const LABEL_CHAR_WIDTH = 8;
/** Extra margin so a wide label (e.g. a 4-digit year) displays fully. */
const LABEL_MARGIN = 8;

/**
 * The "Lus par an" bar chart of /stats (all-mode only): a HORIZONTAL scroll view where each year
 * has a fixed-width group — two tight bars (finished in READ_COLOR, abandoned in ABANDONED_COLOR,
 * heights = count / max count of the chart), each bar being a bottom-aligned COLUMN so its count
 * floats just above the bar's own top, ROTATED -90° (the layout box does not rotate, only the
 * render pivots; numberOfLines=1 keeps a multi-digit count on one line instead of wrapping into
 * stacked digits), and the year label centered under the pair. A legend under the chart maps each
 * color to its meaning. With many years the chart scrolls horizontally instead of being squeezed.
 */
@Component({
  imports: [ScrollView, Text, View],
  selector: 'app-bar-chart',
  template: `
    <scroll-view horizontal class="bars-scroll" testID="bars-scroll">
      <view class="bars-row">
        @for (g of groups(); track g.key) {
          <view class="year-group" [testID]="'group-' + g.key" [style]="{ width: groupWidth() }">
            <view class="bars">
              @if (!hideZero() || g.read > 0) {
                <view class="bar-col">
                  <view class="count-wrap" [testID]="'count-wrap-read-' + g.key">
                    <text class="count" [testID]="'bar-count-read-' + g.key" [numberOfLines]="1" [style]="{ transform: [{ rotate: '-90deg' }] }">{{ g.read }}</text>
                  </view>
                  <view class="bar" [testID]="'bar-read-' + g.key" [style]="{ height: px(g.read), backgroundColor: READ_COLOR }" />
                </view>
              }
              @if (!hideZero() || g.abandoned > 0) {
                <view class="bar-col">
                  <view class="count-wrap" [testID]="'count-wrap-abandoned-' + g.key">
                    <text class="count" [testID]="'bar-count-abandoned-' + g.key" [numberOfLines]="1" [style]="{ transform: [{ rotate: '-90deg' }] }">{{ g.abandoned }}</text>
                  </view>
                  <view class="bar" [testID]="'bar-abandoned-' + g.key" [style]="{ height: px(g.abandoned), backgroundColor: ABANDONED_COLOR }" />
                </view>
              }
            </view>
            <text class="year-label">{{ g.label }}</text>
          </view>
        }
      </view>
    </scroll-view>
    <view class="legend">
      <view class="legend-row">
        <view class="legend-dot" [style]="{ backgroundColor: READ_COLOR }" />
        <text class="legend-label">{{ t('stats.counts.read') }}</text>
      </view>
      <view class="legend-row">
        <view class="legend-dot" [style]="{ backgroundColor: ABANDONED_COLOR }" />
        <text class="legend-label">{{ t('stats.counts.abandoned') }}</text>
      </view>
    </view>
  `,
  styles: `
    :host { align-self: stretch; }
    .bars-scroll { flex-grow: 0; }
    /* Fixed width per group = exactly the two bars (2 × 14 px), plus a one-bar-width (14 px)
       gap between groups: the groupings stay clearly visible. */
    .bars-row { flex-direction: row; align-items: flex-end; gap: ${BAR_WIDTH}px; padding-right: ${BAR_WIDTH}px; }
    /* Width set inline ([style] width): base = the two bars, widened when the widest label
       (e.g. a 4-digit year) needs more room. */
    .year-group { align-items: center; }
    /* The two bars of one year are tight together, bottom-aligned; each bar is a COLUMN so its
       count floats just above the bar's own top, whatever the bar height. */
    .bars { flex-direction: row; align-items: flex-end; }
    .bar-col { width: ${BAR_WIDTH}px; align-items: center; }
    /* Fixed-size zone above the bar; the label sits at the bottom of it, i.e. right on top of the
       bar. The zone is 40 px wide (3 digits fit on one line, no ellipsis) and centered over the
       14 px bar — only the rotated render is visible, so the overflow never shows. */
    .count-wrap { width: ${COUNT_WIDTH}px; height: ${COUNTS_HEIGHT}px; justify-content: flex-end; align-items: center; align-self: center; }
    .count { font-size: 13px; color: var(--color--text); }
    .bar { width: ${BAR_WIDTH}px; border-radius: 3px 3px 0 0; }
    .year-label { margin-top: 6px; font-size: 13px; color: var(--color--text-muted); }
    .legend { flex-direction: row; gap: 16px; margin-top: 12px; align-self: center; }
    .legend-row { flex-direction: row; align-items: center; gap: 8px; }
    .legend-dot { width: 12px; height: 12px; border-radius: 6px; }
    .legend-label { font-size: 15px; color: var(--color--text); }
  `,
})
export class BarChartComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The bar groups, in display order ("Lus par an": one per year; "Par mois": one per month). */
  readonly groups = input.required<readonly BarGroup[]>();
  /** When true, a 0-count bar is hidden together with its count (the group label stays). */
  readonly hideZero = input(false);

  protected readonly READ_COLOR = READ_COLOR;
  protected readonly ABANDONED_COLOR = ABANDONED_COLOR;

  /** The chart's 100% reference: the tallest bar's count (1 when all counts are 0). */
  private readonly max = computed(() => maxBarCount(this.groups()));

  /** A bar's height in points: count / max * the fixed chart height. */
  protected px(count: number): number {
    return Math.round((barHeightPct(count, this.max()) / 100) * CHART_HEIGHT);
  }

  /**
   * The group width: the base two bars (2 × BAR_WIDTH), widened when the widest label is larger
   * (a 4-digit year "2025" ≈ 32 px > 28 px) so the label displays fully, plus a small margin.
   */
  protected readonly groupWidth = computed(() => {
    const widest = Math.max(0, ...this.groups().map((g) => g.label.length));
    return Math.max(BAR_WIDTH * 2, widest * LABEL_CHAR_WIDTH + LABEL_MARGIN);
  });
}
