import { Component, effect, inject, input, output, signal } from '@angular/core';
import { Modal, Pressable, Text, TextInput, View, VisualEffect } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import type { PalItem } from '../../domain/pal.ts';

/**
 * The "Modifier" modal of /pal: backdrop ("Fermer" closes it) + a card with the item's title,
 * the PAL-line field (testID edit-item-input) prefilled with the item's raw line, the error
 * line, and the "Enregistrer" button (disabled while a save is running or the line is blank).
 * The component owns the edited text (reset from initialText each time the modal opens); the
 * parent owns the save itself (item/initialText/busy/error in, save/dismissed out). Owns the
 * .edit-card CSS and the field/button styles the card uses; the backdrop comes from
 * styles/backdrop.css.
 */
@Component({
  selector: 'app-pal-edit-modal',
  imports: [Modal, Pressable, Text, TextInput, View, VisualEffect],
  styleUrls: ['../styles/backdrop.css'],
  template: `
    <modal [visible]="item() !== null" transparent animationType="fade" (requestClose)="dismissed.emit()">
      <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="dismissed.emit()">
        <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
      </pressable>
      @if (item(); as item) {
        <view class="edit-card">
          <text class="menu-title">{{ t('pal.edit.title', { title: item.title }) }}</text>
          <text-input
            class="add-input"
            testID="edit-item-input"
            [(value)]="editText"
            [accessibilityLabel]="t('pal.edit.fieldLabel')"
          />
          @if (error()) {
            <text class="error" testID="edit-item-error">{{ t('pal.edit.error') }}</text>
          }
          <pressable
            accessibilityRole="button"
            class="add-button"
            [disabled]="busy() || !editText().trim()"
            (press)="save.emit(editText())"
          >
            <text class="add-label">{{ t('common.save') }}</text>
          </pressable>
        </view>
      }
    </modal>
  `,
  styles: `
    .edit-card {
      position: absolute; top: 25%; left: 24px; right: 24px;
      gap: 8px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .add-input {
      padding: 12px; border-radius: 10px;
      background-color: var(--color--input-bg);
      border: 1px solid var(--color--border);
      color: var(--color--text); font-size: 16px;
    }
    .add-button { align-items: center; padding: 14px; border-radius: 10px; background-color: var(--color--secondary); }
    .add-label { color: var(--color--text); font-size: 16px; font-weight: 600; }
    .error { color: var(--color--error); font-size: 14px; }
  `,
})
export class PalEditModalComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The item being edited, null when the modal is closed (drives the modal's visibility). */
  readonly item = input<PalItem | null>(null);
  /** The item's raw PAL line (no dash) the field is prefilled with each time the modal opens. */
  readonly initialText = input('');
  /** True while a save is running: the "Enregistrer" button is disabled. */
  readonly busy = input(false);
  /** True when the last save failed: the error line shows. */
  readonly error = input(false);
  /** "Enregistrer": emits the edited line (the parent trims it and runs the save). */
  readonly save = output<string>();
  /** The backdrop "Fermer" / requestClose: the modal is dismissed without saving. */
  readonly dismissed = output<void>();

  /** The edited PAL line; prefilled from initialText whenever the modal opens. */
  protected readonly editText = signal('');
  private readonly prefill = effect(() => {
    if (this.item() !== null) this.editText.set(this.initialText());
  });
}
