import { Component, computed, input } from '@angular/core';
import { ScrollView, Text, View } from '@ng-native/components';
import { COLOR_PALETTE } from '../../domain/colors.ts';
import type { YearCount } from '../../domain/workflows/load-stats.ts';
import { barHeightPct, maxBarCount } from './bar-chart.ts';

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
    <scroll-view horizontal class="bars-scroll" testID="per-year-scroll">
      <view class="bars-row">
        @for (yb of perYear(); track yb.year) {
          <view class="year-group" [testID]="'per-year-' + yb.year">
            <view class="bars">
              <view class="bar-col">
                <view class="count-wrap" [testID]="'count-wrap-read-' + yb.year">
                  <text class="count" [testID]="'bar-count-read-' + yb.year" [numberOfLines]="1" [style]="{ transform: [{ rotate: '-90deg' }] }">{{ yb.read }}</text>
                </view>
                <view class="bar" [testID]="'bar-read-' + yb.year" [style]="{ height: px(yb.read), backgroundColor: READ_COLOR }" />
              </view>
              <view class="bar-col">
                <view class="count-wrap" [testID]="'count-wrap-abandoned-' + yb.year">
                  <text class="count" [testID]="'bar-count-abandoned-' + yb.year" [numberOfLines]="1" [style]="{ transform: [{ rotate: '-90deg' }] }">{{ yb.abandoned }}</text>
                </view>
                <view class="bar" [testID]="'bar-abandoned-' + yb.year" [style]="{ height: px(yb.abandoned), backgroundColor: ABANDONED_COLOR }" />
              </view>
            </view>
            <text class="year-label">{{ yb.year }}</text>
          </view>
        }
      </view>
    </scroll-view>
    <view class="legend">
      <view class="legend-row">
        <view class="legend-dot" [style]="{ backgroundColor: READ_COLOR }" />
        <text class="legend-label">livres finis</text>
      </view>
      <view class="legend-row">
        <view class="legend-dot" [style]="{ backgroundColor: ABANDONED_COLOR }" />
        <text class="legend-label">livres abandonnés</text>
      </view>
    </view>
  `,
  styles: `
    :host { align-self: stretch; }
    .bars-scroll { flex-grow: 0; }
    /* Fixed width per year group; the wider gap between groups shows the year groupings. */
    .bars-row { flex-direction: row; align-items: flex-end; gap: 24px; padding-right: 24px; }
    .year-group { width: 64px; align-items: center; }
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
  /** The per-year terminated counts, ascending by year (StatsData.perYear, all-mode only). */
  readonly perYear = input.required<readonly YearCount[]>();

  protected readonly READ_COLOR = READ_COLOR;
  protected readonly ABANDONED_COLOR = ABANDONED_COLOR;

  /** The chart's 100% reference: the tallest bar's count (1 when all counts are 0). */
  private readonly max = computed(() => maxBarCount(this.perYear()));

  /** A bar's height in points: count / max * the fixed chart height. */
  protected px(count: number): number {
    return Math.round((barHeightPct(count, this.max()) / 100) * CHART_HEIGHT);
  }
}
