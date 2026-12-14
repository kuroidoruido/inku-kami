import { Component, computed, inject, input } from '@angular/core';
import { ColorScheme, Screen } from '@ng-native/device';
import type { TypeCount } from '../../domain/workflows/load-stats.ts';
import { CircleElementDirective, SvgElementDirective } from '../svg.ts';
import { type DonutDash, donutDashes, donutSlices } from './donut.ts';

/** Border color: `var(--color--text)` resolved per scheme (native SVG props take no CSS vars). */
const TEXT_COLOR = { light: '#101014', dark: '#ffffff' } as const;
/** Background color: `var(--color--bg)` resolved per scheme (the center hole's fill). */
const BG_COLOR = { light: '#f5f5f7', dark: '#101014' } as const;

/**
 * A donut chart drawn with react-native-svg (ships with Expo Go): one `<circle>` per slice
 * with a thick `stroke` and a `strokeDasharray` cutting its arc — real arcs, so no segment
 * splitting. The full underlay circle in the text color shows through the 2 px gaps
 * between dashes: those gaps ARE the slice separators (no separate elements). A 2 px outer
 * border circle and a center disc (background color, 2 px border) punch the hole. Outer
 * diameter 80% of the screen width, hole about 20%.
 */
@Component({
  selector: 'app-donut',
  // SvgElementDirective/CircleElementDirective (svg.ts) type the raw <svg>/<circle> bindings for
  // the AOT checker — no schema needed, the rest of the template stays fully checked.
  imports: [SvgElementDirective, CircleElementDirective],
  template: `
    <!-- viewBox passed as its native props (minX/minY/vbWidth/vbHeight + align/meetOrSlice): the JS
         wrapper that parses viewBox/preserveAspectRatio is bypassed, and without align the
         native SvgView does not scale the viewBox to the view — the donut would draw at 100x100 px. -->
    <svg
      class="donut"
      [style]="{ width: size(), height: size() }"
      [width]="size()"
      [height]="size()"
      [minX]="0"
      [minY]="0"
      [vbWidth]="100"
      [vbHeight]="100"
      align="xMidYMid"
      [meetOrSlice]="0"
      testID="donut"
    >
      <circle cx="50" cy="50" [r]="radius()" fill="none" [stroke]="borderColor()" [strokeWidth]="ringVb()" testID="donut-underlay" />
      @for (dash of dashes(); track dash.type) {
        <circle
          cx="50"
          cy="50"
          [r]="radius()"
          fill="none"
          [stroke]="dash.color"
          [strokeWidth]="ringVb()"
          [strokeDasharray]="dash.dasharray"
          [strokeDashoffset]="dash.dashoffset"
          [testID]="'donut-slice-' + dash.type"
        />
      }
      <circle cx="50" cy="50" [r]="outerBorderRadius()" fill="none" [stroke]="borderColor()" [strokeWidth]="borderWidthVb()" testID="donut-outer-border" />
      <circle cx="50" cy="50" [r]="holeRadius()" [fill]="bgColor()" [stroke]="borderColor()" [strokeWidth]="borderWidthVb()" testID="donut-hole" />
    </svg>
  `,
  styles: `
    .donut { align-self: center; }
  `,
})
export class DonutComponent {
  private readonly screen = inject(Screen);
  private readonly colorScheme = inject(ColorScheme);

  /** The per-type counts with their colors; the slices' angles are computed here (donutSlices). */
  readonly types = input.required<readonly TypeCount[]>();
  readonly total = input.required<number>();

  /** Outer diameter: 80% of the screen width; hole: 20%; ring thickness: the rest / 2. */
  protected readonly size = computed(() => Math.round(this.screen.window().width * 0.8));
  private readonly hole = computed(() => Math.round(this.screen.window().width * 0.2));
  private readonly ring = computed(() => (this.size() - this.hole()) / 2);

  /** Everything is computed in a 100×100 viewBox: 1 vb unit = size/100 pt. */
  private readonly toVb = computed(() => 100 / this.size());
  /** Ring thickness in viewBox units. */
  protected readonly ringVb = computed(() => this.ring() * this.toVb());
  /** Circle radius in viewBox units, centered so the ring fits in the 100×100 box. */
  protected readonly radius = computed(() => 50 - this.ringVb() / 2);
  /** The 2 px borders (outer ring, hole, slice separators) in viewBox units. */
  protected readonly borderWidthVb = computed(() => 2 * this.toVb());
  protected readonly outerBorderRadius = computed(() => 50 - this.borderWidthVb() / 2);
  protected readonly holeRadius = computed(() => (this.hole() / 2) * this.toVb());

  /** The slices' arcs as circle dashes; the gap at each dash's end shows the underlay = separator. */
  protected readonly dashes = computed<DonutDash[]>(() => donutDashes(donutSlices(this.types(), this.total()), this.radius(), this.borderWidthVb()));

  /** 2 px borders: black in light theme, white in dark (var(--color--text) resolved). */
  protected readonly borderColor = computed(() => TEXT_COLOR[this.colorScheme.current()]);
  /** The center hole's fill: var(--color--bg) resolved. */
  protected readonly bgColor = computed(() => BG_COLOR[this.colorScheme.current()]);
}
