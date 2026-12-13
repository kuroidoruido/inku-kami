import { Component, computed, inject, input } from '@angular/core';
import { View } from '@ng-native/components';
import { Screen } from '@ng-native/device';
import type { TypeCount } from '../../domain/workflows/load-stats.ts';
import { type DonutSegment, donutSegments, donutSlices, sliceBoundaries } from './donut.ts';

/**
 * A donut chart drawn with plain views (no native chart dependency, works in Expo Go):
 * one absolutely positioned border-segment view per ≤90° segment (full-size circle, only
 * its top border colored, rotated by the segment's start angle) so the slices fill the whole
 * ring; then, ON TOP, one 2 px radial separator line per boundary between slices, a 2 px
 * border around the outer ring, and a center disc in the background color punching the
 * hole with its own 2 px border. All borders are `var(--color--text)` — black in light
 * theme, white in dark. Outer diameter 80% of the screen width, hole about 20%.
 */
@Component({
  imports: [View],
  selector: 'app-donut',
  template: `
    <view class="donut" [style]="donutStyle()" testID="donut">
      @for (segment of segments(); track segment.type + ':' + $index) {
        <view class="slice" [style]="sliceStyle(segment)" [testID]="'donut-slice-' + segment.type" />
      }
      @for (boundary of boundaries(); track boundary) {
        <view class="separator" [style]="separatorStyle(boundary)" testID="donut-separator" />
      }
      <view class="outer-border" [style]="outerBorderStyle()" testID="donut-outer-border" />
      <view class="hole" [style]="holeStyle()" testID="donut-hole" />
    </view>
  `,
  styles: `
    .donut { align-items: center; justify-content: center; }
    .slice, .separator, .outer-border, .hole { position: absolute; }
    .hole { background-color: var(--color--bg); }
  `,
})
export class DonutComponent {
  private readonly screen = inject(Screen);

  /** The per-type counts with their colors; the slices' angles are computed here (donutSlices). */
  readonly types = input.required<readonly TypeCount[]>();
  readonly total = input.required<number>();

  /** Outer diameter: 80% of the screen width; hole: 20%; ring thickness: the rest / 2. */
  private readonly size = computed(() => Math.round(this.screen.window().width * 0.8));
  private readonly hole = computed(() => Math.round(this.screen.window().width * 0.2));
  private readonly ring = computed(() => (this.size() - this.hole()) / 2);

  protected readonly slices = computed(() => donutSlices(this.types(), this.total()));

  /** The renderable segments (≤90° each): together they fill the whole 360° ring. */
  protected readonly segments = computed<DonutSegment[]>(() => donutSegments(this.slices()));

  /** One separator per boundary between slices (each slice's start angle). */
  protected readonly boundaries = computed<number[]>(() => sliceBoundaries(this.slices()));

  protected donutStyle() {
    return { width: this.size(), height: this.size() };
  }

  /** The colored arc: top border only, rotated to the segment's start angle. */
  protected sliceStyle(segment: DonutSegment) {
    const s = this.size();
    return {
      width: s,
      height: s,
      borderRadius: s / 2,
      borderWidth: this.ring(),
      borderColor: 'transparent',
      borderTopColor: segment.color,
      transform: `rotate(${segment.startAngle}deg)`,
    };
  }

  /** A 2 px radial line across the ring at the boundary angle — on top, so it stays visible. */
  protected separatorStyle(boundary: number) {
    const s = this.size();
    const r = this.ring();
    return {
      left: s / 2 - 1,
      top: s / 2 - r / 2,
      width: 2,
      height: r,
      backgroundColor: 'var(--color--text)',
      transform: `rotate(${boundary}deg)`,
    };
  }

  /** The 2 px outer border of the ring, drawn last so the slices cannot cover it. */
  protected outerBorderStyle() {
    const s = this.size();
    return { width: s, height: s, borderRadius: s / 2, borderWidth: 2, borderColor: 'var(--color--text)' };
  }

  /** The center disc punches the hole and carries its own 2 px border — black in light, white in dark. */
  protected holeStyle() {
    return { width: this.hole(), height: this.hole(), borderRadius: this.hole() / 2, borderWidth: 2, borderColor: 'var(--color--text)' };
  }
}
