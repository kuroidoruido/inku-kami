import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, TextInput, View, VisualEffect } from '@ng-native/components';
import { Keyboard } from '@ng-native/device';
import { parsePal, STATUS_TRANSITIONS, type PalItem, type ReadStatus } from '../../domain/pal.ts';
import { AddItem } from '../../domain/workflows/add-item.ts';
import { CopyItem } from '../../domain/workflows/copy-item.ts';
import { EditItem } from '../../domain/workflows/edit-item.ts';
import { LoadHome, type PalData } from '../../domain/workflows/load-home.ts';
import { MoveItem } from '../../domain/workflows/move-item.ts';
import { DividerComponent } from '../divider.ts';
import { formatDateDMY } from '../format-date.ts';
import { itemBarColor, palMetaLine } from '../pal-meta.ts';
import { STATUS_LABEL } from '../pal-status.ts';

/** One collapsible section of the full-year view: a status, its French label, its items. */
interface PalSection {
  readonly status: ReadStatus;
  readonly label: string;
  readonly items: PalItem[];
}

/** The statuses in display order: finis, abandonnés, en cours, à lire (labels: pal-status.ts). */
const SECTIONS: readonly ReadStatus[] = ['READ', 'ABANDONED', 'READING', 'TO_READ'];

/** One entry of a book's ⋮ menu: a move action, the copy action, the edit action, or a separator. */
type MoveMenuEntry =
  | { readonly kind: 'item'; readonly label: string; readonly target: ReadStatus; readonly position: 'top' | 'bottom' }
  | { readonly kind: 'copy'; readonly label: string }
  | { readonly kind: 'edit'; readonly label: string }
  | { readonly kind: 'sep' };

/**
 * The sections collapsed by default for a given year: finis and abandonnés, unless nothing
 * is in progress and nothing to read — then they start open (en cours and à lire always do).
 */
function defaultCollapsed(pal: PalData): ReadonlySet<ReadStatus> {
  const hasActive = pal.reading.length > 0 || pal.toRead.length > 0;
  return hasActive ? new Set<ReadStatus>(['READ', 'ABANDONED']) : new Set<ReadStatus>();
}

/**
 * The full current-year PAL (docs/navigation.md §2.5), reached from the home's "Voir plus"
 * button: one collapsible section per status — finis and abandonnés collapsed by default,
 * unless en cours and à lire are both empty, in which case they start open —
 * each header showing the item count and a triangle (◀ collapsed, ▼ open). The top bar has
 * a round back button (accessibility label "Retour") to /home and, on the right, a year
 * picker (dropdown of the years that have a `<year>.md` file in the repo) — choosing a year
 * shows that year's full PAL. Above the sections, one line gives the shown year's bounds:
 * startOfYear left-aligned, endOfYear right-aligned, as "dd/MM/yyyy" — the frontmatter's
 * startOfYear/endOfYear, defaulting to 01/01/<year> and 31/12/<year> when absent.
 */
@Component({
  imports: [DividerComponent, Modal, Pressable, SafeAreaView, ScrollView, Text, TextInput, View, VisualEffect],
  selector: 'app-pal-year',
  styleUrls: ['../styles/pal-sections.css', '../styles/backdrop.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }" [style]="screenStyle()">
      <scroll-view class="body" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" [contentContainerStyle]="{ paddingBottom: 24 }">
        <view class="topbar">
          <pressable accessibilityRole="button" accessibilityLabel="Retour" class="back-button" (press)="goBack()">
            <text class="back-arrow">←</text>
          </pressable>
          <pressable
            accessibilityRole="button"
            class="year-picker"
            [accessibilityLabel]="'Année : ' + current()?.year"
            (press)="menuOpen.set(true)"
          >
            <text class="year">{{ current()?.year }} ▼</text>
          </pressable>
        </view>
        @if (moveError()) {
          <text class="error" testID="move-error">Le déplacement a échoué, réessaie.</text>
        }
        <view class="year-bounds">
          <text class="year-bound">Début : {{ startOfYearLabel() }}</text>
          <text class="year-bound">Fin : {{ endOfYearLabel() }}</text>
        </view>
        @for (section of sections(); track section.status) {
          @if (!$first) {
            <app-divider testID="pal-section-divider" />
          }
          <pressable
            accessibilityRole="button"
            class="section-header"
            [accessibilityLabel]="section.label + ', ' + section.items.length + ' livres'"
            [accessibilityState]="{ expanded: !isCollapsed(section.status) }"
            (press)="toggle(section.status)"
          >
            <text class="section-title">{{ section.label }}</text>
            <view class="section-right">
              <text class="section-count">{{ section.items.length }}</text>
              <text class="triangle">{{ isCollapsed(section.status) ? '◀' : '▼' }}</text>
            </view>
          </pressable>
          @if (!isCollapsed(section.status)) {
            @for (item of section.items; track item.origin.file + ':' + item.origin.line) {
              <view class="item item-row">
                <view class="item-bar" testID="item-bar" [style]="{ backgroundColor: barColor(item) ?? 'transparent' }" />
                <view class="item-body">
                  <text class="item-title">{{ item.title }}</text>
                  <text class="item-meta">{{ meta(item) }}</text>
                  @if (dates(item)) {
                    <text class="item-dates">{{ dates(item) }}</text>
                  }
                </view>
                <pressable
                  accessibilityRole="button"
                  class="item-actions"
                  [accessibilityLabel]="'Actions pour ' + item.title"
                  (press)="openMenu(item)"
                >
                  <text class="dots">⋮</text>
                </pressable>
              </view>
            }
          }
        }
        @if (sections().length > 0) {
          <app-divider testID="pal-section-divider" />
        }
        <view class="add-section">
          <text class="section-title">Ajouter un livre</text>
          <text-input
            class="add-input"
            testID="add-item-input"
            [(value)]="newItem"
            placeholder="Titre ((type)) [auteur = …]"
            accessibilityLabel="Ligne du livre à ajouter, sans le tiret"
          />
          @if (addError()) {
            <text class="error" testID="add-item-error">L'ajout a échoué, réessaie.</text>
          }
          <pressable
            accessibilityRole="button"
            class="add-button"
            [disabled]="addBusy() || !newItem().trim()"
            (press)="add('top')"
          >
            <text class="add-label">Ajouter en haut de la pile</text>
          </pressable>
          <pressable
            accessibilityRole="button"
            class="add-button"
            [disabled]="addBusy() || !newItem().trim()"
            (press)="add('bottom')"
          >
            <text class="add-label">Ajouter en bas de la pile</text>
          </pressable>
        </view>
      </scroll-view>

      <modal [visible]="menuOpen()" transparent animationType="fade" (requestClose)="menuOpen.set(false)">
        <pressable class="backdrop" accessibilityRole="button" accessibilityLabel="Fermer" (press)="menuOpen.set(false)">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        <view class="menu-card">
          <text class="menu-title">Année</text>
          @for (y of years(); track y) {
            <pressable
              accessibilityRole="button"
              class="menu-item"
              [accessibilityLabel]="'Année ' + y"
              [accessibilityState]="{ selected: current()?.year === '' + y }"
              (press)="selectYear(y)"
            >
              <text class="menu-item-label">{{ y }}</text>
            </pressable>
          }
        </view>
      </modal>

      <modal [visible]="menuFor() !== null" transparent animationType="fade" (requestClose)="closeMenu()">
        <pressable class="backdrop" accessibilityRole="button" accessibilityLabel="Fermer" (press)="closeMenu()">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        @if (menuFor(); as item) {
          <view class="move-card">
            <text class="menu-title">{{ item.title }}</text>
            @for (opt of menuOptionsOf(item); track $index) {
              @if (opt.kind === 'item') {
                <pressable
                  accessibilityRole="button"
                  class="menu-item"
                  [accessibilityLabel]="opt.label"
                  (press)="move(item, opt.target, opt.position)"
                >
                  <text class="menu-item-label">{{ opt.label }}</text>
                </pressable>
              } @else if (opt.kind === 'copy') {
                <pressable
                  accessibilityRole="button"
                  class="menu-item"
                  [accessibilityLabel]="opt.label"
                  (press)="copyLine(item)"
                >
                  <text class="menu-item-label">{{ opt.label }}</text>
                </pressable>
              } @else if (opt.kind === 'edit') {
                <pressable
                  accessibilityRole="button"
                  class="menu-item"
                  [accessibilityLabel]="opt.label"
                  (press)="openEdit(item)"
                >
                  <text class="menu-item-label">{{ opt.label }}</text>
                </pressable>
              } @else {
                <view class="menu-sep" testID="menu-sep" />
              }
            }
          </view>
        }
      </modal>

      <modal [visible]="editFor() !== null" transparent animationType="fade" (requestClose)="closeEdit()">
        <pressable class="backdrop" accessibilityRole="button" accessibilityLabel="Fermer" (press)="closeEdit()">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        @if (editFor(); as item) {
          <view class="edit-card">
            <text class="menu-title">Modifier : {{ item.title }}</text>
            <text-input
              class="add-input"
              testID="edit-item-input"
              [(value)]="editText"
              accessibilityLabel="Ligne PAL du livre, sans le tiret"
            />
            @if (editError()) {
              <text class="error" testID="edit-item-error">La modification a échoué, réessaie.</text>
            }
            <pressable
              accessibilityRole="button"
              class="add-button"
              [disabled]="editBusy() || !editText().trim()"
              (press)="saveEdit(item)"
            >
              <text class="add-label">Enregistrer</text>
            </pressable>
          </view>
        }
      </modal>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .topbar { flex-direction: row; align-items: center; justify-content: space-between; margin-bottom: var(--size--half); }
    .back-button {
      width: 40px; height: 40px; border-radius: 20px;
      align-items: center; justify-content: center;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .back-arrow { font-size: 18px; line-height: 40px; text-align: center; color: var(--color--text); }
    .year { font-size: 18px; font-weight: 700; color: var(--color--text); }
    .year-picker { padding: var(--size--half); }
    .year-bounds { flex-direction: row; justify-content: space-between; margin-bottom: var(--size--half); }
    .year-bound { font-size: 14px; color: var(--color--text-muted); }
    .item-dates { font-size: 13px; color: var(--color--text-muted); }
    .menu-card {
      position: absolute; top: 72px; right: 24px; min-width: 140px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
    .menu-sep { height: 1px; background-color: var(--color--border); margin: 4px 0; }
    /* The move menu's card, bounded on both sides (as on the home) so a long title wraps instead of overflowing. */
    .move-card {
      position: absolute; top: 30%; left: 24px; right: 24px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    /* The "Modifier" modal: same card as the move menu, with the PAL-line field + save button. */
    .edit-card {
      position: absolute; top: 25%; left: 24px; right: 24px;
      gap: 8px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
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
export class PalYearComponent {
  private readonly router = inject(Router);
  private readonly loadHome = inject(LoadHome);
  private readonly addItem = inject(AddItem);
  private readonly moveItem = inject(MoveItem);
  private readonly copyItem = inject(CopyItem);
  private readonly editItem = inject(EditItem);
  private readonly keyboard = inject(Keyboard);

  /**
   * While the keyboard is up (the "Ajouter un livre" field focused), pad the page's bottom by
   * the keyboard height: Expo Go pans the window rather than resizing it, so without this the
   * scroll view keeps the full window height and the focused field ends up under the keyboard.
   * Padding (not a height bound) keeps the view's own background painted over the whole window,
   * so no black band appears behind the keyboard. Same rule as the settings screen.
   */
  protected readonly screenStyle = computed(() => ({
    paddingBottom: this.keyboard.visible() ? this.keyboard.height() + this.keyboard.windowTop : 0,
  }));

  /** Resolved by `palResolver` on the /pal route (routes.ts): the current PAL year's data. */
  protected readonly pal = input.required<PalData>();

  /** Resolved by `palYearsResolver`: the years that have a `<year>.md` file in the repo. */
  protected readonly years = input.required<number[]>();

  /** The PAL data shown — starts as the resolved current year, changes with the year picker. */
  protected readonly current = signal<PalData | null>(null);
  private readonly init = effect(() => {
    if (!this.current()) {
      this.current.set(this.pal());
      this.collapsed.set(defaultCollapsed(this.pal()));
    }
  });

  /** Whether the year dropdown (modal) is open. */
  protected readonly menuOpen = signal(false);

  /** Collapsed state per status; defaults re-apply on every year change (defaultCollapsed). */
  private readonly collapsed = signal<ReadonlySet<ReadStatus>>(new Set());

  /** The shown year's non-empty sections, in display order. */
  protected readonly sections = computed<PalSection[]>(() => {
    const pal = this.current();
    if (!pal) return [];
    const byStatus: Record<ReadStatus, PalItem[]> = {
      READ: pal.read,
      ABANDONED: pal.abandoned,
      READING: pal.reading,
      TO_READ: pal.toRead,
    };
    return SECTIONS.filter((s) => byStatus[s].length > 0).map((s) => ({
      status: s,
      label: STATUS_LABEL[s],
      items: byStatus[s],
    }));
  });

  /** The year picker: show the PAL of the chosen year, with that year's default collapse state. */
  protected async selectYear(year: number): Promise<void> {
    this.menuOpen.set(false);
    const data = await this.loadHome.palFor(year);
    this.current.set(data);
    this.collapsed.set(defaultCollapsed(data));
  }

  protected isCollapsed(status: ReadStatus): boolean {
    return this.collapsed().has(status);
  }

  protected toggle(status: ReadStatus): void {
    const next = new Set(this.collapsed());
    if (next.has(status)) next.delete(status);
    else next.add(status);
    this.collapsed.set(next);
  }

  protected meta(item: PalItem): string {
    return palMetaLine(item, this.current()?.implicitSource ?? null);
  }

  /** The left bar's color: the colors.type entry of the item's book type, null when none. */
  protected barColor(item: PalItem): string | null {
    return itemBarColor(item, this.current()?.typeColors);
  }

  /**
   * The item's started/ended dates as "yyyy-MM-dd -> yyyy-MM-dd" (the tags are stored ISO).
   * Empty when neither is present; a missing side is simply omitted — "yyyy-MM-dd ->" and
   * "-> yyyy-MM-dd" are valid.
   */
  protected dates(item: PalItem): string {
    const s = item.started ?? '';
    const e = item.ended ?? '';
    if (s && e) return `${s} -> ${e}`;
    if (s) return `${s} ->`;
    if (e) return `-> ${e}`;
    return '';
  }

  /** The shown year's start, "dd/MM/yyyy": frontmatter startOfYear, else 01/01/<year>. */
  protected readonly startOfYearLabel = computed(() => {
    const pal = this.current();
    return pal ? formatDateDMY(pal.startOfYear ?? `${pal.year}-01-01`) : '';
  });

  /** The shown year's end, "dd/MM/yyyy": frontmatter endOfYear, else 31/12/<year>. */
  protected readonly endOfYearLabel = computed(() => {
    const pal = this.current();
    return pal ? formatDateDMY(pal.endOfYear ?? `${pal.year}-12-31`) : '';
  });

  /** The round back button: back to /home. */
  protected goBack(): void {
    void this.router.navigate(['/home']);
  }

  /** The "Ajouter un livre" form: the typed PAL line (without the dash) and its state. */
  protected readonly newItem = signal('');
  protected readonly addBusy = signal(false);
  protected readonly addError = signal(false);

  /**
   * "Ajouter en haut/bas de la pile": the typed line joins the TO READ section of the shown
   * year's file at the top or the end (AddItem use case → commit → pull --rebase → push).
   * The new item shows immediately (optimistic local add); when the sync ends the year's PAL
   * is reloaded. A failure reloads the real PAL and shows the error line.
   */
  protected async add(position: 'top' | 'bottom'): Promise<void> {
    const pal = this.current();
    const text = this.newItem().trim();
    if (!pal || !text || this.addBusy()) return;
    this.addBusy.set(true);
    this.addError.set(false);
    this.applyLocalAdd(text, position);
    this.newItem.set('');
    const outcome = await this.addItem.run(Number(pal.year), text, position);
    this.addBusy.set(false);
    if (!outcome.ok) this.addError.set(true);
    this.current.set(await this.loadHome.palFor(Number(pal.year)));
  }

  /** Optimistic add: parse the typed line and put the item at the top or end of the à lire list. */
  private applyLocalAdd(text: string, position: 'top' | 'bottom'): void {
    const cur = this.current();
    if (!cur) return;
    const parsed = parsePal(`## TO READ\n\n- ${text}\n`, `${cur.year}.md`);
    const item = parsed.items[0];
    if (!item) return;
    this.current.set({ ...cur, toRead: position === 'top' ? [item, ...cur.toRead] : [...cur.toRead, item] });
  }

  /** The item whose ⋮ menu is open, null when the menu is closed; set when a move fails. */
  protected readonly menuFor = signal<PalItem | null>(null);
  protected readonly moveError = signal(false);

  /** The ⋮ button: open the move menu of this item. */
  protected openMenu(item: PalItem): void {
    this.menuFor.set(item);
  }

  protected closeMenu(): void {
    this.menuFor.set(null);
  }

  /**
   * The move menu of an item, as an ordered list of entries (items and separators), in three
   * groups: the position moves in the CURRENT section — "Déplacer vers le haut"/"vers le bas",
   * each only when the item is not already first/last of it — then the state transitions
   * "Déplacer vers <état>" (STATUS_TRANSITIONS, as on the home, landing at the end of the
   * target section), then on Finis/Abandonnés only "Remettre à En cours"/"Remettre à À lire"
   * (top of the reading / to-read list), then "Copier dans le presse-papier" (the raw PAL
   * line without the dash, to paste into the "Ajouter un livre" field), and last the
   * "Modifier" group opening the edit modal. Groups are separated
   * by one horizontal trait, and empty groups vanish with their trait: never a trait at the
   * start/end or two in a row.
   */
  protected menuOptionsOf(item: PalItem): MoveMenuEntry[] {
    const siblings = this.sections().find((s) => s.status === item.status)?.items ?? [];
    const idx = siblings.findIndex((i) => i.origin.file === item.origin.file && i.origin.line === item.origin.line);
    const positionGroup: MoveMenuEntry[] = [];
    if (idx > 0) positionGroup.push({ kind: 'item', label: 'Déplacer vers le haut', target: item.status, position: 'top' });
    if (idx >= 0 && idx < siblings.length - 1) {
      positionGroup.push({ kind: 'item', label: 'Déplacer vers le bas', target: item.status, position: 'bottom' });
    }
    const transitionGroup: MoveMenuEntry[] = STATUS_TRANSITIONS[item.status].map((target) => ({
      kind: 'item',
      label: 'Déplacer vers ' + STATUS_LABEL[target],
      target,
      position: 'bottom',
    }));
    const resetGroup: MoveMenuEntry[] =
      item.status === 'READ' || item.status === 'ABANDONED'
        ? [
            { kind: 'item', label: 'Remettre à En cours', target: 'READING', position: 'top' },
            { kind: 'item', label: 'Remettre à À lire', target: 'TO_READ', position: 'top' },
          ]
        : [];
    const copyGroup: MoveMenuEntry[] = [{ kind: 'copy', label: 'Copier dans le presse-papier' }];
    const editGroup: MoveMenuEntry[] = [{ kind: 'edit', label: 'Modifier' }];
    const entries: MoveMenuEntry[] = [];
    for (const group of [positionGroup, transitionGroup, resetGroup, copyGroup, editGroup].filter((g) => g.length > 0)) {
      if (entries.length > 0) entries.push({ kind: 'sep' });
      entries.push(...group);
    }
    return entries;
  }

  /**
   * A menu entry: move the item in the shown year's PAL file (MoveItem → commit → pull
   * --rebase → push). The item moves visually right away (optimistic local update); the year's
   * PAL is reloaded when the sync ends, and a failure reloads the real PAL and shows the error
   * line.
   */
  protected async move(item: PalItem, target: ReadStatus, position: 'top' | 'bottom'): Promise<void> {
    const pal = this.current();
    this.closeMenu();
    this.moveError.set(false);
    this.applyLocalMove(item, target, position);
    const outcome = await this.moveItem.move(item, target, position);
    if (!outcome.ok) this.moveError.set(true);
    if (pal) this.current.set(await this.loadHome.palFor(Number(pal.year)));
  }

  /**
   * "Copier dans le presse-papier": put the item's raw PAL line (without the leading dash) on
   * the clipboard via the CopyItem use case, then close the menu. No file change, no commit.
   */
  protected async copyLine(item: PalItem): Promise<void> {
    this.closeMenu();
    await this.copyItem.run(item);
  }

  /** The item being edited in the "Modifier" modal, null when closed; the field's PAL line. */
  protected readonly editFor = signal<PalItem | null>(null);
  protected readonly editText = signal('');
  protected readonly editBusy = signal(false);
  protected readonly editError = signal(false);

  /** "Modifier": open the edit modal, the field prefilled with the item's raw PAL line (no dash). */
  protected async openEdit(item: PalItem): Promise<void> {
    this.closeMenu();
    const line = await this.editItem.lineOf(item);
    if (line === null) return;
    this.editText.set(line);
    this.editError.set(false);
    this.editFor.set(item);
  }

  protected closeEdit(): void {
    this.editFor.set(null);
  }

  /**
   * "Enregistrer" of the edit modal: replace the item's line in its PAL file (EditItem → the
   * pending change "<year> - update <new title>" → debounced commit → push). The year's PAL is
   * reloaded when the write ends; a failure shows the error line.
   */
  protected async saveEdit(item: PalItem): Promise<void> {
    const pal = this.current();
    const text = this.editText().trim();
    if (!pal || !text || this.editBusy()) return;
    this.editBusy.set(true);
    this.editError.set(false);
    const outcome = await this.editItem.run(item, text);
    this.editBusy.set(false);
    if (!outcome.ok) {
      this.editError.set(true);
      return;
    }
    this.closeEdit();
    this.current.set(await this.loadHome.palFor(Number(pal.year)));
  }

  /** Optimistic move: the item leaves its status list and lands at the top or end of the target's. */
  private applyLocalMove(item: PalItem, target: ReadStatus, position: 'top' | 'bottom'): void {
    const cur = this.current();
    if (!cur) return;
    const isItem = (i: PalItem) => i.origin.file === item.origin.file && i.origin.line === item.origin.line;
    const moved: PalItem = { ...item, status: target };
    const place = (list: PalItem[]) => {
      const rest = list.filter((i) => !isItem(i));
      return position === 'top' ? [moved, ...rest] : [...rest, moved];
    };
    this.current.set({
      ...cur,
      read: target === 'READ' ? place(cur.read) : cur.read.filter((i) => !isItem(i)),
      abandoned: target === 'ABANDONED' ? place(cur.abandoned) : cur.abandoned.filter((i) => !isItem(i)),
      reading: target === 'READING' ? place(cur.reading) : cur.reading.filter((i) => !isItem(i)),
      toRead: target === 'TO_READ' ? place(cur.toRead) : cur.toRead.filter((i) => !isItem(i)),
    });
  }
}
