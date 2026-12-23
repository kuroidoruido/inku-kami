import { Component, inject, model, signal } from '@angular/core';
import { Modal, Pressable, Text, TextInput, View, VisualEffect } from '@ng-native/components';
import { COLOR_PALETTE, NO_COLOR } from '../../domain/colors.ts';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { LoadHome } from '../../domain/workflows/load-home.ts';
import type { ColorGroup } from '../../domain/workflows/save-colors.ts';

/** The color-group labels/add-labels as message keys (shared with the /stats chart sections). */
const GROUP_KEYS: Record<ColorGroup, { label: MessageKey; addLabel: MessageKey }> = {
  type: { label: 'colors.group.type', addLabel: 'colors.add.type' },
  source: { label: 'colors.group.source', addLabel: 'colors.add.source' },
  'bought-state': { label: 'colors.group.boughtState', addLabel: 'colors.add.boughtState' },
  language: { label: 'colors.group.language', addLabel: 'colors.add.language' },
};

/**
 * One line of the "Couleurs" section in /settings: an entry name, its color (null = the grey
 * circle, not saved) and whether a PAL file uses it (used → plain text name, no trash button).
 */
export interface ColorRow {
  name: string;
  color: string | null;
  used: boolean;
}

/**
 * The "Couleurs" section of /settings (after "Implicite tags"), one group per color group
 * ("Type" from the PAL files' types, "Source" from their sources, plus bought state and
 * language): one line per entry — a colored circle (grey = no color), the name (a text field
 * only when NOT used in any PAL file, plain text otherwise) and a trash button (only when
 * unused). The circle opens the shared palette modal (12 colors + Valider). The section owns
 * the entries, exposed as the two-way `colorEntries` model: the parent binds it and reads it on
 * save (SaveColors into config.json's colors.<group>). "Type" defaults to roman/BD when no book
 * has a type.
 */
@Component({
  imports: [Modal, Pressable, Text, TextInput, View, VisualEffect],
  selector: 'app-color-section',
  template: `
    <view class="section">
      <text class="section-title">{{ t('settings.colors.title') }}</text>
      @for (g of colorGroups; track g.key) {
        <text class="label">{{ g.label }}</text>
        @for (e of colorEntries()[g.key]; track $index) {
          <view class="color-row">
            <pressable
              accessibilityRole="button"
              [accessibilityLabel]="t('settings.colors.colorLabel', { label: g.label, name: e.name || t('settings.colors.newEntry') })"
              (press)="openColorPicker(g.key, $index)"
            >
              <view class="color-circle" [style]="{ backgroundColor: e.color ?? noColor }" />
            </pressable>
            @if (e.used) {
              <text class="color-name">{{ e.name }}</text>
            } @else {
              <text-input
                class="input color-name-input"
                testID="color-name-{{ g.key }}-{{ $index }}"
                [placeholder]="t('settings.colors.namePlaceholder', { label: g.label })"
                [value]="e.name"
                (changeText)="setColorName(g.key, $index, $event)"
              />
            }
            @if (!e.used) {
              <pressable
                accessibilityRole="button"
                [accessibilityLabel]="t('settings.colors.deleteLabel', { label: g.label, name: e.name || t('settings.colors.newEntry') })"
                class="trash"
                (press)="removeColorEntry(g.key, $index)"
              >
                <text class="trash-icon">🗑</text>
              </pressable>
            }
          </view>
        }
        <pressable accessibilityRole="button" class="button button-secondary" (press)="addColorEntry(g.key)">
          <text class="button-label">{{ g.addLabel }}</text>
        </pressable>
      }
    </view>

    <modal [visible]="colorPicker() !== null" transparent animationType="fade" (requestClose)="closeColorPicker()">
      <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="closeColorPicker()">
        <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
      </pressable>
      <view class="picker-card">
        <text class="section-title">{{ t('settings.colors.pickerTitle') }}</text>
        <view class="palette">
          @for (c of palette; track c) {
            <pressable
              class="palette-item"
              accessibilityRole="button"
              [accessibilityLabel]="t('settings.colors.paletteItemLabel', { color: c })"
              [accessibilityState]="{ selected: pickedColor() === c }"
              (press)="pickedColor.set(c)"
            >
              <view class="color-circle" [class.color-circle-selected]="pickedColor() === c" [style]="{ backgroundColor: c }" />
            </pressable>
          }
        </view>
        <pressable accessibilityRole="button" class="button" [disabled]="!pickedColor()" (press)="validateColor()">
          <text class="button-label">{{ t('common.validate') }}</text>
        </pressable>
      </view>
    </modal>
  `,
  styleUrls: ['../styles/common.css', '../styles/backdrop.css'],
  styles: `
    .section { gap: var(--size--half); padding: var(--size--1) 0 24px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--color--text); }
    .color-row { flex-direction: row; align-items: center; gap: var(--size--half); }
    .color-name { flex: 1; font-size: 16px; color: var(--color--text); }
    .color-name-input { flex: 1; }
    .color-circle {
      width: 28px; height: 28px; border-radius: 14px;
      border: 1px solid var(--color--border-strong);
    }
    .color-circle-selected { border-width: 3px; border-color: var(--color--text); }
    .trash { padding: 6px; }
    .trash-icon { font-size: 18px; }
    .picker-card {
      position: absolute; top: 25%; left: 24px; right: 24px;
      gap: var(--size--1); padding: 16px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    /* 12 colors in exactly 2 rows of 6: each item takes a sixth of the row. */
    .palette { flex-direction: row; flex-wrap: wrap; gap: 10px 0; }
    .palette-item { width: 16.666%; align-items: center; padding: 5px 0; }
  `,
})
export class ColorSectionComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  private readonly loadHome = inject(LoadHome);

  /** The color entries per group, two-way bound to the parent's `colorEntries` signal (read there on save). */
  readonly colorEntries = model<Record<ColorGroup, ColorRow[]>>({
    type: [],
    source: [],
    'bought-state': [],
    language: [],
  });

  protected readonly palette = COLOR_PALETTE;
  protected readonly noColor = NO_COLOR;
  protected readonly colorGroups: readonly { key: ColorGroup; label: string; addLabel: string }[] = (
    ['type', 'source', 'bought-state', 'language'] as const
  ).map((key) => ({ key, label: this.t(GROUP_KEYS[key].label), addLabel: this.t(GROUP_KEYS[key].addLabel) }));
  /** The palette modal: which group/entry is being colored, and the picked color until Valider. */
  protected readonly colorPicker = signal<{ group: ColorGroup; index: number } | null>(null);
  protected readonly pickedColor = signal<string | null>(null);

  protected openColorPicker(group: ColorGroup, index: number): void {
    this.pickedColor.set(this.colorEntries()[group][index]?.color ?? null);
    this.colorPicker.set({ group, index });
  }

  protected closeColorPicker(): void {
    this.colorPicker.set(null);
  }

  /** "Valider" of the palette modal: the picked color becomes the entry's color. */
  protected validateColor(): void {
    const picker = this.colorPicker();
    const color = this.pickedColor();
    if (!picker || !color) return;
    this.colorEntries.update((all) => ({
      ...all,
      [picker.group]: all[picker.group].map((e, i) => (i === picker.index ? { ...e, color } : e)),
    }));
    this.closeColorPicker();
  }

  protected setColorName(group: ColorGroup, index: number, name: string): void {
    this.colorEntries.update((all) => ({
      ...all,
      [group]: all[group].map((e, i) => (i === index && !e.used ? { ...e, name } : e)),
    }));
  }

  protected addColorEntry(group: ColorGroup): void {
    this.colorEntries.update((all) => ({ ...all, [group]: [...all[group], { name: '', color: null, used: false }] }));
  }

  protected removeColorEntry(group: ColorGroup, index: number): void {
    this.colorEntries.update((all) => ({
      ...all,
      [group]: all[group].filter((e, i) => i !== index || e.used),
    }));
  }

  /** Prefill each group's lines: values used in the PAL files + the saved colors (roman/BD default for "type"). */
  private readonly prefillColors = (async () => {
    const [types, sources, boughtStates, languages, savedColors, implicitTags] = await Promise.all([
      this.loadHome.types(),
      this.loadHome.sources(),
      this.loadHome.boughtStates(),
      this.loadHome.languages(),
      this.loadHome.colors(),
      this.loadHome.implicitTags(),
    ]);
    const used: Record<ColorGroup, Set<string>> = {
      type: new Set(types),
      source: new Set(sources),
      'bought-state': new Set(boughtStates),
      language: new Set(languages),
    };
    // The implicit tags (Implicite tags) belong to their group too, marked used (referenced by
    // config.json, so no trash button here).
    for (const key of ['source', 'bought-state', 'language'] as const) {
      const implicit = implicitTags[key] ?? '';
      if (implicit) used[key].add(implicit);
    }
    const fallback: Record<ColorGroup, string[]> = { type: ['roman', 'BD'], source: [], 'bought-state': [], language: [] };
    const next: Record<ColorGroup, ColorRow[]> = { type: [], source: [], 'bought-state': [], language: [] };
    for (const g of this.colorGroups) {
      const saved = savedColors[g.key] ?? {};
      const names = new Set([...used[g.key], ...Object.keys(saved)]);
      const list = names.size > 0 ? [...names].sort((a, b) => a.localeCompare(b)) : fallback[g.key];
      next[g.key] = list.map((name) => ({ name, color: saved[name] ?? null, used: used[g.key].has(name) }));
    }
    this.colorEntries.set(next);
  })();
}
