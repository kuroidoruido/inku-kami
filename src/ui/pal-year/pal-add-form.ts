import { Component, inject, input, output, signal } from '@angular/core';
import { Pressable, Text, TextInput, View } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';

/** The "Ajouter un livre" form's submit: the typed PAL line (without the dash) and the target position. */
export interface AddBookSubmit {
  readonly text: string;
  readonly position: 'top' | 'bottom';
}

/**
 * The "Ajouter un livre" section of /pal: the PAL-line field (testID add-item-input) and the
 * two "Ajouter en haut/bas de la pile" buttons, disabled while an add is running or the typed
 * line is blank. The component owns the typed text and clears it once submitted; the parent
 * owns the add itself (busy/error state in, submit out). The .section-title style comes from
 * the shared styles/pal-sections.css.
 */
@Component({
  selector: 'app-pal-add-form',
  imports: [Pressable, Text, TextInput, View],
  styleUrls: ['../styles/pal-sections.css'],
  template: `
    <view class="add-section">
      <text class="section-title">{{ t('pal.add.title') }}</text>
      <text-input
        class="add-input"
        testID="add-item-input"
        [(value)]="text"
        [placeholder]="t('pal.add.placeholder')"
        [accessibilityLabel]="t('pal.add.fieldLabel')"
      />
      @if (error()) {
        <text class="error" testID="add-item-error">{{ t('pal.add.error') }}</text>
      }
      <pressable
        accessibilityRole="button"
        class="add-button"
        [disabled]="busy() || !text().trim()"
        (press)="onSubmit('top')"
      >
        <text class="add-label">{{ t('pal.add.top') }}</text>
      </pressable>
      <pressable
        accessibilityRole="button"
        class="add-button"
        [disabled]="busy() || !text().trim()"
        (press)="onSubmit('bottom')"
      >
        <text class="add-label">{{ t('pal.add.bottom') }}</text>
      </pressable>
    </view>
  `,
  styles: `
    .add-section { gap: var(--size--half); padding-top: 12px; margin-bottom: var(--size--1); }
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
export class PalAddFormComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** True while an add is running: both buttons are disabled. */
  readonly busy = input(false);
  /** True when the last add failed: the error line shows. */
  readonly error = input(false);
  /** A button pressed: emits the typed line and the position ('top'/'bottom' of the à lire pile). */
  readonly submit = output<AddBookSubmit>();

  /** The typed PAL line (without the dash); cleared once submitted. */
  protected readonly text = signal('');

  /** One of the two add buttons: emit the submit, then clear the field. */
  protected onSubmit(position: 'top' | 'bottom'): void {
    this.submit.emit({ text: this.text(), position });
    this.text.set('');
  }
}
