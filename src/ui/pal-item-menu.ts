import { computed, type Signal, signal, type WritableSignal } from '@angular/core';
import type { PalItem, ReadStatus } from '../domain/pal.ts';
import type { PalData } from '../domain/workflows/load-home.ts';
import type { MoveItem } from '../domain/workflows/move-item.ts';
import { applyLocalMove } from './pal-local.ts';
import type { ItemMenuEntry } from './pal-menu.ts';

/** The shared ⋮ item-menu state and actions of the home and /pal screens (pal-menu.ts owns the modal itself). */
export interface ItemMenuController {
  /** The item whose ⋮ menu is open, null when the menu is closed. */
  readonly menuFor: WritableSignal<PalItem | null>;
  /** Set when a move fails, cleared on the next attempt. */
  readonly moveError: WritableSignal<boolean>;
  /** The entries of the open menu; empty when closed. */
  readonly menuEntries: Signal<readonly ItemMenuEntry[]>;
  /** The ⋮ button: open the menu of this item. */
  openMenu(item: PalItem): void;
  closeMenu(): void;
  /** A menu entry was picked: a move, or a non-move action (copy, edit) via `onAction`. */
  onPicked(entry: ItemMenuEntry): void;
  /**
   * A "Déplacer vers <état>" entry: the item moves visually right away (optimistic local
   * update of the shown PAL), then the file rewrite + commit + pull --rebase + push runs. When
   * it ends the PAL is reloaded (fresh line numbers); on failure the real PAL is reloaded back
   * and the error line shows.
   */
  move(item: PalItem, target: ReadStatus, position?: 'top' | 'bottom'): Promise<void>;
}

/**
 * The ⋮ menu controller shared by the home and /pal: open/close state, the entries computed by
 * the caller's `entries` builder (home: transitionsMenuEntries; /pal: fullMenuEntries with the
 * item's section siblings), the optimistic move + reload. The caller keeps the parts that
 * differ — the entries, the PAL reload (home: LoadHome.pal(); /pal: palFor of the shown year),
 * and the non-move actions (copy/edit on /pal) through `onAction`.
 */
export function createItemMenu(
  moveItem: MoveItem,
  options: {
    /** The screen's shown PAL, updated optimistically on a move and reloaded after it. */
    current: WritableSignal<PalData | null>;
    /** The menu entries of an item. */
    entries: (item: PalItem) => readonly ItemMenuEntry[];
    /** Reload the shown PAL after a move. */
    reload: (pal: PalData) => Promise<PalData>;
    /** Non-move entries (copy, edit on /pal). */
    onAction?: (entry: ItemMenuEntry, item: PalItem) => void;
  },
): ItemMenuController {
  const menuFor = signal<PalItem | null>(null);
  const moveError = signal(false);
  const menuEntries = computed<readonly ItemMenuEntry[]>(() => {
    const item = menuFor();
    return item ? options.entries(item) : [];
  });
  function openMenu(item: PalItem): void {
    menuFor.set(item);
  }
  function closeMenu(): void {
    menuFor.set(null);
  }
  function onPicked(entry: ItemMenuEntry): void {
    const item = menuFor();
    if (!item) return;
    if (entry.kind === 'item') void move(item, entry.target, entry.position);
    else options.onAction?.(entry, item);
  }
  async function move(item: PalItem, target: ReadStatus, position: 'top' | 'bottom' = 'bottom'): Promise<void> {
    closeMenu();
    moveError.set(false);
    const pal = options.current();
    if (pal) options.current.set(applyLocalMove(pal, item, target, position));
    const outcome = await moveItem.move(item, target, position);
    if (!outcome.ok) moveError.set(true);
    if (pal) options.current.set(await options.reload(pal));
  }
  return { menuFor, moveError, menuEntries, openMenu, closeMenu, onPicked, move };
}
