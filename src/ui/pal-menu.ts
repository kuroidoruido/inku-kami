import { Component, inject, input, output } from '@angular/core';
import { Modal, Pressable, Text, View, VisualEffect } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../domain/i18n/translate.ts';
import { type PalItem, type ReadStatus, STATUS_TRANSITIONS } from '../domain/pal.ts';
import { STATUS_KEY } from './pal-status.ts';

/** The translator handed to the pure menu-entry builders (the component's Translate.t). */
export type TranslateFn = (key: MessageKey, params?: TranslateParams) => string;

/** One entry of a book's ⋮ menu: a move action, the copy action, the edit action, or a separator. */
export type ItemMenuEntry =
  | { readonly kind: 'item'; readonly label: string; readonly target: ReadStatus; readonly position: 'top' | 'bottom' }
  | { readonly kind: 'copy'; readonly label: string }
  | { readonly kind: 'edit'; readonly label: string }
  | { readonly kind: 'sep' };

/**
 * The home's ⋮ menu of an item: its available state transitions "Déplacer vers <état>"
 * (STATUS_TRANSITIONS), each landing at the END of the target section (position 'bottom').
 * Pure: the entry list depends on the item's status only.
 */
export function transitionsMenuEntries(item: PalItem, t: TranslateFn): ItemMenuEntry[] {
  return STATUS_TRANSITIONS[item.status].map(
    (target): ItemMenuEntry => ({
      kind: 'item',
      label: t('pal.menu.moveTo', { label: t(STATUS_KEY[target]) }),
      target,
      position: 'bottom',
    }),
  );
}

/**
 * The /pal ⋮ menu of an item, as an ordered list of entries, in groups: the position moves in
 * the CURRENT section (siblings) — "Déplacer vers le haut"/"vers le bas", each only when the
 * item is not already first/last of it — then the state transitions "Déplacer vers <état>"
 * (STATUS_TRANSITIONS, as on the home, landing at the end of the target section), then on
 * Finis/Abandonnés only "Remettre à En cours"/"Remettre à À lire" (top of the reading /
 * to-read list), then "Copier dans le presse-papier" (the raw PAL line without the dash, to
 * paste into the "Ajouter un livre" field), and last the "Modifier" group opening the edit
 * modal. Groups are separated by one horizontal trait, and empty groups vanish with their
 * trait: never a trait at the start/end or two in a row. Pure.
 */
export function fullMenuEntries(item: PalItem, siblings: PalItem[], t: TranslateFn): ItemMenuEntry[] {
  const idx = siblings.findIndex((i) => i.origin.file === item.origin.file && i.origin.line === item.origin.line);
  const positionGroup: ItemMenuEntry[] = [];
  if (idx > 0) positionGroup.push({ kind: 'item', label: t('pal.menu.moveUp'), target: item.status, position: 'top' });
  if (idx >= 0 && idx < siblings.length - 1) {
    positionGroup.push({ kind: 'item', label: t('pal.menu.moveDown'), target: item.status, position: 'bottom' });
  }
  const transitionGroup: ItemMenuEntry[] = transitionsMenuEntries(item, t);
  const resetGroup: ItemMenuEntry[] =
    item.status === 'READ' || item.status === 'ABANDONED'
      ? [
          { kind: 'item', label: t('pal.menu.resetTo', { label: t(STATUS_KEY.READING) }), target: 'READING', position: 'top' },
          { kind: 'item', label: t('pal.menu.resetTo', { label: t(STATUS_KEY.TO_READ) }), target: 'TO_READ', position: 'top' },
        ]
      : [];
  const copyGroup: ItemMenuEntry[] = [{ kind: 'copy', label: t('pal.menu.copy') }];
  const editGroup: ItemMenuEntry[] = [{ kind: 'edit', label: t('pal.menu.edit') }];
  const entries: ItemMenuEntry[] = [];
  for (const group of [positionGroup, transitionGroup, resetGroup, copyGroup, editGroup].filter((g) => g.length > 0)) {
    if (entries.length > 0) entries.push({ kind: 'sep' });
    entries.push(...group);
  }
  return entries;
}

/**
 * The shared ⋮ item menu — the single modal (backdrop + card + entries) used by the home
 * (state transitions only, transitionsMenuEntries) and /pal (full menu, fullMenuEntries)
 * instead of two copy-pasted modals. `item` null means closed; the card shows the item's
 * title above the entries. The parent owns the actions: it clears its menu item on `picked`
 * (the chosen entry) and on `dismissed` (backdrop "Fermer" / requestClose). This component is
 * the single owner of the menu card's CSS (.menu-card/.menu-title/.menu-item/.menu-sep); the
 * backdrop styles come from styles/backdrop.css.
 */
@Component({
  selector: 'app-item-menu',
  imports: [Modal, Pressable, Text, View, VisualEffect],
  styleUrls: ['styles/backdrop.css'],
  template: `
    <modal [visible]="item() !== null" transparent animationType="fade" (requestClose)="dismissed.emit()">
      <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="dismissed.emit()">
        <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
      </pressable>
      @if (item(); as item) {
        <view class="menu-card">
          <text class="menu-title">{{ item.title }}</text>
          @for (entry of entries(); track $index) {
            @if (entry.kind === 'sep') {
              <view class="menu-sep" testID="menu-sep" />
            } @else {
              <pressable accessibilityRole="button" class="menu-item" [accessibilityLabel]="entry.label" (press)="picked.emit(entry)">
                <text class="menu-item-label">{{ entry.label }}</text>
              </pressable>
            }
          }
        </view>
      }
    </modal>
  `,
  styles: `
    .menu-card {
      position: absolute; top: 30%; left: 24px; right: 24px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
    .menu-sep { height: 1px; background-color: var(--color--border); margin: 4px 0; }
  `,
})
export class ItemMenuComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the shared Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);

  /** The item whose menu is open, null when closed (drives the modal's visibility). */
  readonly item = input<PalItem | null>(null);
  /** The menu entries, computed by the parent from the item (transitionsMenuEntries / fullMenuEntries). */
  readonly entries = input.required<readonly ItemMenuEntry[]>();
  /** A pressable entry: emits the chosen entry (the parent clears its menu item). */
  readonly picked = output<ItemMenuEntry>();
  /** The backdrop "Fermer" / requestClose: the menu is dismissed without a choice. */
  readonly dismissed = output<void>();
}
