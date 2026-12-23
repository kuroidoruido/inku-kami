import { Component, computed, inject, model, signal } from '@angular/core';
import { Modal, Pressable, Text, View, VisualEffect } from '@ng-native/components';
import { APP_LANGUAGES, type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { LoadHome } from '../../domain/workflows/load-home.ts';
import type { LanguagePreference } from '../../domain/workflows/save-language.ts';

/** One option of the language picker: 'system', or an app language code ('fr', 'en'). */
interface LanguageOption {
  readonly value: LanguagePreference;
  /** The label as shown: the translated "System" for 'system', the native language name otherwise (never translated). */
  readonly label: string;
}

/**
 * Each app language's name in the language itself — shown as-is in the picker, NEVER
 * translated ("English", "Français"). A language without an entry here is not offered.
 */
const NATIVE_LANGUAGE_NAMES: Record<string, string> = {
  fr: 'Français',
  en: 'English',
};

/**
 * The "Générale" section of /settings (right after "Profil"): one "Langue" row showing the
 * current choice; tapping it opens a modal with "Système"/"System" FIRST (the only option
 * translated through the catalogs), then every app language (APP_LANGUAGES) sorted
 * alphabetically by its native name, each with a check mark on the active one. The section owns
 * the choice as the two-way `language` model: the parent binds it and saves it via SaveLanguage.
 * Prefilled from config.json's `language` (absent = 'system').
 */
@Component({
  imports: [Modal, Pressable, Text, View, VisualEffect],
  selector: 'app-general-section',
  styleUrls: ['../styles/common.css', '../styles/backdrop.css'],
  template: `
    <view class="section">
      <text class="section-title">{{ t('settings.general.title') }}</text>
      <view class="language-row">
        <text class="label">{{ t('settings.general.language') }}</text>
        <pressable
          accessibilityRole="button"
          class="language-value"
          testID="language-picker"
          [accessibilityLabel]="t('settings.general.language')"
          (press)="pickerOpen.set(true)"
        >
          <text class="language-value-label">{{ currentLabel() }}</text>
        </pressable>
      </view>
    </view>

    <modal [visible]="pickerOpen()" transparent animationType="fade" (requestClose)="pickerOpen.set(false)">
      <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="pickerOpen.set(false)">
        <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
      </pressable>
      @if (pickerOpen()) {
        <view class="menu-card">
          <text class="menu-title">{{ t('settings.general.language') }}</text>
          @for (option of options(); track option.value) {
            <pressable
              accessibilityRole="button"
              class="menu-item"
              [accessibilityLabel]="option.label"
              [accessibilityState]="{ selected: option.value === language() }"
              [testID]="'language-option-' + option.value"
              (press)="pick(option.value)"
            >
              <text class="menu-item-label">{{ option.label }}</text>
              @if (option.value === language()) {
                <text class="menu-check" testID="language-check">✓</text>
              }
            </pressable>
          }
        </view>
      }
    </modal>
  `,
  styles: `
    .section { gap: var(--size--half); padding: var(--size--1) 0 24px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--color--text); }
    .language-row { flex-direction: row; align-items: center; justify-content: space-between; }
    .language-value { padding: 8px 12px; border-radius: 8px; background-color: var(--color--surface); border: 1px solid var(--color--border); }
    .language-value-label { font-size: 15px; color: var(--color--text); }
    .menu-card {
      position: absolute; top: 30%; left: 24px; right: 24px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { flex-direction: row; align-items: center; justify-content: space-between; padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
    .menu-check { font-size: 16px; color: var(--color--primary); }
  `,
})
export class GeneralSectionComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  private readonly loadHome = inject(LoadHome);

  /** The chosen language, two-way bound to the parent's `language` signal (saved there via SaveLanguage). */
  readonly language = model<LanguagePreference>('system');

  /** Whether the language picker modal is open. */
  protected readonly pickerOpen = signal(false);

  /** The picker's options: System first (translated), then the app languages by native name, alphabetical. */
  protected readonly options = computed<readonly LanguageOption[]>(() => {
    const system: LanguageOption = { value: 'system', label: this.t('settings.general.system') };
    const languages = APP_LANGUAGES.filter((l) => NATIVE_LANGUAGE_NAMES[l] !== undefined)
      .map((l): LanguageOption => ({ value: l as LanguagePreference, label: NATIVE_LANGUAGE_NAMES[l] }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return [system, ...languages];
  });

  /** The label of the current choice, as shown on the row. */
  protected readonly currentLabel = computed(() => this.options().find((o) => o.value === this.language())?.label ?? this.t('settings.general.system'));

  /** Pick an option: update the model and close the modal. */
  protected pick(value: LanguagePreference): void {
    this.language.set(value);
    this.pickerOpen.set(false);
  }

  /** Prefill the choice from config.json's `language` (absent = 'system'). */
  private readonly prefillLanguage = (async () => {
    this.language.set(await this.loadHome.language());
  })();
}
