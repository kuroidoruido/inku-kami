import { Component, inject, input, output } from '@angular/core';
import { type LayoutEvent, Pressable, Text, View } from '@ng-native/components';
import { NativeGesture } from '@ng-native/components/gestures';
import { WorkletStyle } from '@ng-native/components/reanimated';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import type { PalItem, ReadStatus } from '../../domain/pal.ts';
import type { RowDrag } from '../pal-drag.ts';
import { PalItemRowComponent } from '../pal-item-row.ts';

/** One collapsible section of the full-year view: a status, its French label, its items. */
export interface PalSection {
  readonly status: ReadStatus;
  readonly label: string;
  readonly items: PalItem[];
}

/** One row's `(layout)` event, re-emitted for the parent's drag geometry. */
export interface SectionRowLayout {
  readonly item: PalItem;
  readonly event: LayoutEvent;
}

/**
 * One collapsible section block of /pal: the header (title, item count, ◀ collapsed / ▼ open
 * triangle, toggling on press) and, when expanded, the item rows with the thick `insert-line`
 * where a dragged book would land. The parent (pal-year.ts) owns the whole drag & drop logic and
 * hands the per-row wiring down as function inputs (rowDragFor/rowShift/meta/barColor/dates);
 * this component only renders and re-emits events. The header/count/triangle styles come from the
 * shared styles/pal-sections.css; the .insert-line CSS lived in pal-year.ts and moves here verbatim.
 */
@Component({
  selector: 'app-section-block',
  imports: [NativeGesture, PalItemRowComponent, Pressable, Text, View, WorkletStyle],
  styleUrls: ['../styles/pal-sections.css'],
  template: `
    <view class="section-block" (layout)="layout.emit($event)">
      <pressable
        accessibilityRole="button"
        class="section-header"
        [accessibilityLabel]="t('pal.section.count', { label: section().label, count: section().items.length })"
        [accessibilityState]="{ expanded: !collapsed() }"
        (press)="toggle.emit()"
      >
        <text class="section-title">{{ section().label }}</text>
        <view class="section-right">
          <text class="section-count">{{ section().items.length }}</text>
          <text class="triangle">{{ collapsed() ? '◀' : '▼' }}</text>
        </view>
      </pressable>
      @if (!collapsed()) {
        @for (item of section().items; track item.origin.file + ':' + item.origin.line) {
          @if (insertIndex() === $index) {
            <view class="insert-line" testID="insert-line" />
          }
          <app-pal-item-row
            testID="pal-row"
            [item]="item"
            [meta]="meta()(item)"
            [barColor]="barColor()(item)"
            [dates]="dates()(item)"
            (actions)="actions.emit($event)"
            [gesture]="rowDragFor()(item).pan"
            [workletStyle]="rowDragFor()(item).slide"
            [style]="rowShift()(item)"
            (layout)="rowLayout.emit({ item, event: $event })"
          />
        }
        @if (insertIndex() === section().items.length) {
          <view class="insert-line" testID="insert-line" />
        }
      }
    </view>
  `,
  styles: `
    .insert-line { height: 4px; border-radius: 2px; margin: 2px 8px; background-color: var(--color--primary); }
  `,
})
export class SectionBlockComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The section shown: its status, French label and items. */
  readonly section = input.required<PalSection>();
  /** True while the section is collapsed (its items are hidden). */
  readonly collapsed = input.required<boolean>();
  /**
   * The hovered drop index within THIS section while a drag is active (the insertion line is drawn
   * before that row, or after the last one when it equals the item count); null when the hover is on
   * another section or none. Computed by the parent from its drag state.
   */
  readonly insertIndex = input<number | null>(null);
  /** The parent's per-row drag wiring: the pan gesture + worklet style of the row's long-press drag. */
  readonly rowDragFor = input.required<(item: PalItem) => RowDrag>();
  /** The parent's per-row shift while dragging (the rows at/after the hover make room). */
  readonly rowShift = input.required<(item: PalItem) => Record<string, unknown> | null>();
  /** The parent's meta line of the row ("auteurs, type, source" — palMetaLine). */
  readonly meta = input.required<(item: PalItem) => string>();
  /** The parent's left bar color of the row (itemBarColor), null when none. */
  readonly barColor = input.required<(item: PalItem) => string | null>();
  /** The parent's dates line of the row ("yyyy-MM-dd -> yyyy-MM-dd" — palDatesLine). */
  readonly dates = input.required<(item: PalItem) => string>();
  /** The header was pressed: the parent toggles this section's collapsed state. */
  readonly toggle = output<void>();
  /** The section block's own (layout), for the parent's drag geometry. */
  readonly layout = output<LayoutEvent>();
  /** A row's (layout), for the parent's drag geometry. */
  readonly rowLayout = output<SectionRowLayout>();
  /** A row's ⋮ button: the parent opens the item menu for it. */
  readonly actions = output<PalItem>();
}
