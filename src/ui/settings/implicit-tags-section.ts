import { Component, inject, model } from '@angular/core';
import { Switch, Text, TextInput, View } from '@ng-native/components';
import { LoadHome } from '../../domain/workflows/load-home.ts';
import type { ImplicitTagKey, ImplicitTagState } from '../../domain/workflows/save-implicit-tags.ts';

/**
 * The "Implicite tags" section of /settings (right after "Profil"): one row per managed tag —
 * the tag type on the left, a checkbox on the right (checked = an implicit value is defined or
 * wanted); checking reveals a second line with the value's text field. The section owns the
 * tags state, exposed as the two-way `tags` model: the parent binds it and reads it on save
 * (SaveImplicitTags). Prefilled from config.json's implicitTags.
 */
@Component({
  imports: [Switch, Text, TextInput, View],
  selector: 'app-implicit-tags-section',
  template: `
    <view class="section">
      <text class="section-title">Implicite tags</text>
      @for (t of implicitTagDefs; track t.key) {
        <view class="tag-row">
          <text class="label">{{ t.label }}</text>
          <switch
            [accessibilityLabel]="'Définir une valeur implicite pour ' + t.label"
            [checked]="tagState(t.key).enabled"
            (checkedChange)="setTagEnabled(t.key, $event)"
          />
        </view>
        @if (tagState(t.key).enabled) {
          <text-input
            class="input"
            testID="implicit-tag-input-{{ t.key }}"
            placeholder="Valeur implicite"
            [value]="tagState(t.key).value"
            (changeText)="setTagValue(t.key, $event)"
          />
        }
      }
    </view>
  `,
  styleUrls: ['../styles/common.css'],
  styles: `
    .section { gap: var(--size--half); padding: var(--size--1) 0 24px; }
    .section-title { font-size: 20px; font-weight: 700; color: var(--color--text); }
    .tag-row { flex-direction: row; align-items: center; justify-content: space-between; }
  `,
})
export class ImplicitTagsSectionComponent {
  private readonly loadHome = inject(LoadHome);

  /** The tags state, two-way bound to the parent's `tags` signal (read there on save). */
  readonly tags = model<Record<ImplicitTagKey, ImplicitTagState>>({
    source: { enabled: false, value: '' },
    'bought-state': { enabled: false, value: '' },
    language: { enabled: false, value: '' },
  });

  protected readonly implicitTagDefs: readonly { key: ImplicitTagKey; label: string }[] = [
    { key: 'source', label: 'source' },
    { key: 'bought-state', label: 'bought state' },
    { key: 'language', label: 'language' },
  ];

  protected tagState(key: ImplicitTagKey): ImplicitTagState {
    return this.tags()[key];
  }

  protected setTagEnabled(key: ImplicitTagKey, enabled: boolean): void {
    this.tags.update((t) => ({ ...t, [key]: { ...t[key], enabled } }));
  }

  protected setTagValue(key: ImplicitTagKey, value: string): void {
    this.tags.update((t) => ({ ...t, [key]: { ...t[key], value } }));
  }

  /** Prefill the tag checkboxes/values from config.json's implicitTags. */
  private readonly prefillTags = (async () => {
    const current = await this.loadHome.implicitTags();
    this.tags.update((t) => {
      const next = { ...t };
      for (const def of this.implicitTagDefs) {
        const v = current[def.key];
        next[def.key] = { enabled: typeof v === 'string' && v !== '', value: typeof v === 'string' ? v : '' };
      }
      return next;
    });
  })();
}
