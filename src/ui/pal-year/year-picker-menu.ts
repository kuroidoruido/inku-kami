import { Component, inject, input, model, output } from '@angular/core';
import { Modal, Pressable, Text, View, VisualEffect } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';

/**
 * The year picker dropdown of /pal: a modal with a blurred backdrop ("Fermer" closes it) and a
 * card listing the years that have a `<year>.md` file in the repo; the shown year's entry carries
 * the `selected` accessibility state. Picking a year emits `yearSelected` — the parent loads
 * that year's PAL and closes the menu. Owns the .menu-card CSS (moved verbatim from pal-year.ts);
 * the backdrop comes from styles/backdrop.css.
 */
@Component({
  selector: 'app-year-picker-menu',
  imports: [Modal, Pressable, Text, View, VisualEffect],
  styleUrls: ['../styles/backdrop.css'],
  template: `
    <modal [visible]="open()" transparent animationType="fade" (requestClose)="open.set(false)">
      <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="open.set(false)">
        <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
      </pressable>
      <view class="menu-card">
        <text class="menu-title">{{ t('common.year') }}</text>
        @for (y of years(); track y) {
          <pressable
            accessibilityRole="button"
            class="menu-item"
            [accessibilityLabel]="t('common.yearEntryLabel', { value: y })"
            [accessibilityState]="{ selected: currentYear() === '' + y }"
            (press)="yearSelected.emit(y)"
          >
            <text class="menu-item-label">{{ y }}</text>
          </pressable>
        }
      </view>
    </modal>
  `,
  styles: `
    .menu-card {
      position: absolute; top: 72px; right: 24px; min-width: 140px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
  `,
})
export class YearPickerMenuComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** Whether the dropdown is open — two-way bound to the parent's menuOpen signal. */
  readonly open = model(false);
  /** The years that have a `<year>.md` file in the repo, most recent first. */
  readonly years = input.required<number[]>();
  /** The shown year (the file name without .md, '2026'); marks the selected entry. */
  readonly currentYear = input.required<string>();
  /** A year was picked: the parent loads that year's PAL (and closes the menu). */
  readonly yearSelected = output<number>();
}
