import { Component, computed, DestroyRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { type LayoutEvent, Modal, Pressable, type Rect, SafeAreaView, type ScrollEvent, ScrollView, Text, View, VisualEffect } from '@ng-native/components';
import { NativeGesture } from '@ng-native/components/gestures';
import { WorkletStyle } from '@ng-native/components/reanimated';
import { Keyboard, Screen } from '@ng-native/device';
import { Gesture } from 'react-native-gesture-handler';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import type { PalItem, ReadStatus } from '../../domain/pal.ts';
import { AddItem } from '../../domain/workflows/add-item.ts';
import { CopyItem } from '../../domain/workflows/copy-item.ts';
import { EditItem } from '../../domain/workflows/edit-item.ts';
import { LoadHome, type PalData } from '../../domain/workflows/load-home.ts';
import { MoveItem } from '../../domain/workflows/move-item.ts';
import { currentPal } from '../current-pal.ts';
import { DividerComponent } from '../divider.ts';
import { formatDateDMY } from '../format-date.ts';
import { keyboardScreenPadding } from '../keyboard-padding.ts';
import { SCROLL_END_PADDING } from '../layout.ts';
import { PalDataStore } from '../pal-data.ts';
import {
  type DropTarget,
  dropTargetAt,
  EDGE_SCROLL_ZONE,
  makeRowDrag,
  type RowDrag,
  SCROLL_INTERVAL_MS,
  SCROLL_STEP,
  type SectionGeometry,
} from '../pal-drag.ts';
import { useItemMenu } from '../pal-item-menu.ts';
import { PalItemRowComponent } from '../pal-item-row.ts';
import { applyLocalAdd, applyLocalMoveAt } from '../pal-local.ts';
import { fullMenuEntries, ItemMenuComponent } from '../pal-menu.ts';
import { itemBarColor, palDatesLine, palMetaLine } from '../pal-meta.ts';
import { STATUS_KEY } from '../pal-status.ts';
import { type AddBookSubmit, PalAddFormComponent } from './pal-add-form.ts';
import { PalEditModalComponent } from './pal-edit-modal.ts';

/** One collapsible section of the full-year view: a status, its French label, its items. */
interface PalSection {
  readonly status: ReadStatus;
  readonly label: string;
  readonly items: PalItem[];
}

/** The statuses in display order: finis, abandonnés, en cours, à lire (labels: pal-status.ts). */
const SECTIONS: readonly ReadStatus[] = ['READ', 'ABANDONED', 'READING', 'TO_READ'];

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
  imports: [
    DividerComponent,
    ItemMenuComponent,
    Modal,
    NativeGesture,
    PalAddFormComponent,
    PalEditModalComponent,
    PalItemRowComponent,
    Pressable,
    SafeAreaView,
    ScrollView,
    Text,
    View,
    VisualEffect,
    WorkletStyle,
  ],
  selector: 'app-pal-year',
  styleUrls: ['../styles/pal-sections.css', '../styles/backdrop.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }" [style]="screenStyle()">
      <scroll-view
        class="body"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        [contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }"
        [gesture]="scrollNative"
        (scroll)="onScroll($event)"
        (layout)="onScrollViewLayout($event)"
      >
        <view class="topbar">
          <pressable accessibilityRole="button" [accessibilityLabel]="t('pal.back')" class="back-button" (press)="goBack()">
            <text class="back-arrow">←</text>
          </pressable>
          <pressable
            accessibilityRole="button"
            class="year-picker"
            [accessibilityLabel]="t('common.yearPickerLabel', { value: current()?.year ?? '' })"
            (press)="menuOpen.set(true)"
          >
            <text class="year">{{ current()?.year }} ▼</text>
          </pressable>
        </view>
        @if (menu.moveError()) {
          <text class="error" testID="move-error">{{ t('common.moveError') }}</text>
        }
        <view class="year-bounds">
          <text class="year-bound">{{ t('pal.bounds.start', { date: startOfYearLabel() }) }}</text>
          <text class="year-bound">{{ t('pal.bounds.end', { date: endOfYearLabel() }) }}</text>
        </view>
        @for (section of sections(); track section.status) {
          @if (!$first) {
            <app-divider testID="pal-section-divider" />
          }
          <view class="section-block" (layout)="onSectionLayout(section.status, $event)">
            <pressable
              accessibilityRole="button"
              class="section-header"
              [accessibilityLabel]="t('pal.section.count', { label: section.label, count: section.items.length })"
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
                @if (insertLineBefore(section.status, $index)) {
                  <view class="insert-line" testID="insert-line" />
                }
                <app-pal-item-row
                  testID="pal-row"
                  [item]="item"
                  [meta]="meta(item)"
                  [barColor]="barColor(item)"
                  [dates]="dates(item)"
                  (actions)="menu.openMenu($event)"
                  [gesture]="rowDragFor(item).pan"
                  [workletStyle]="rowDragFor(item).slide"
                  [style]="rowShift(item)"
                  (layout)="onRowLayout(section.status, item, $event)"
                />
              }
              @if (insertLineAtEnd(section.status, section.items.length)) {
                <view class="insert-line" testID="insert-line" />
              }
            }
          </view>
        }
        @if (sections().length > 0) {
          <app-divider testID="pal-section-divider" />
        }
        <app-pal-add-form [busy]="addBusy()" [error]="addError()" (submit)="onAddSubmit($event)" />
      </scroll-view>

      <modal [visible]="menuOpen()" transparent animationType="fade" (requestClose)="menuOpen.set(false)">
        <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="menuOpen.set(false)">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        <view class="menu-card">
          <text class="menu-title">{{ t('common.year') }}</text>
          @for (y of years(); track y) {
            <pressable
              accessibilityRole="button"
              class="menu-item"
              [accessibilityLabel]="t('common.yearEntryLabel', { value: y })"
              [accessibilityState]="{ selected: current()?.year === '' + y }"
              (press)="selectYear(y)"
            >
              <text class="menu-item-label">{{ y }}</text>
            </pressable>
          }
        </view>
      </modal>

      <app-item-menu [item]="menu.menuFor()" [entries]="menu.menuEntries()" (picked)="menu.onPicked($event)" (dismissed)="menu.closeMenu()" />

      <app-pal-edit-modal
        [item]="editFor()"
        [initialText]="editText()"
        [busy]="editBusy()"
        [error]="editError()"
        (save)="onEditSave(editFor()!, $event)"
        (dismissed)="closeEdit()"
      />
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
    .menu-card {
      position: absolute; top: 72px; right: 24px; min-width: 140px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
    .error { color: var(--color--error); font-size: 14px; }
    .insert-line { height: 4px; border-radius: 2px; margin: 2px 8px; background-color: var(--color--primary); }
  `,
})
export class PalYearComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  /** Template alias for the status message keys. */
  protected readonly STATUS_KEY = STATUS_KEY;
  private readonly router = inject(Router);
  private readonly loadHome = inject(LoadHome);
  /** Template alias for the shared scroll end padding. */
  protected readonly SCROLL_END_PADDING = SCROLL_END_PADDING;
  private readonly addItem = inject(AddItem);
  private readonly moveItem = inject(MoveItem);
  private readonly copyItem = inject(CopyItem);
  private readonly editItem = inject(EditItem);
  private readonly keyboard = inject(Keyboard);
  private readonly screen = inject(Screen);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scrollView = viewChild(ScrollView);

  /** The scroll view's own native gesture: a row's pan blocks it while a drag is active. */
  private readonly scrollNative = Gesture.Native();

  /** Per-row drag wiring, keyed by the item's origin (file:line). */
  private readonly rowDrags = new Map<string, RowDrag>();
  /** The row being dragged, null when no drag is active. */
  private readonly dragItem = signal<PalItem | null>(null);
  /** The hovered drop target while dragging, null when over no expanded section. */
  private readonly hover = signal<DropTarget | null>(null);

  /**
   * Scroll geometry: the content offset (from `(scroll)`), section rects in CONTENT
   * coordinates, row rects in their section-block coordinates (a row's content-y is
   * section.y + row.y — `(layout)` is relative to the direct parent).
   */
  private readonly contentOffsetY = signal(0);
  private readonly sectionRects = new Map<ReadStatus, Rect>();
  private readonly rowRects = new Map<string, { status: ReadStatus; rect: Rect }>();
  private readonly sectionGeoms = signal<readonly SectionGeometry[]>([]);

  /** Drag anchor: the dragged row's content-y and the content offset when the drag started. */
  private readonly dragRowContentY = signal(0);
  private readonly dragStartOffset = signal(0);
  /** The finger's last content-y while dragging (the drop is computed from it, not from the end event). */
  private readonly lastFingerContentY = signal(0);

  /** Edge auto-scroll state while dragging. */
  private scrollTimer: ReturnType<typeof setInterval> | null = null;
  private scrollDir = 0;

  /** One row's drag wiring: a pan that activates after a 500 ms long-press, lifted via translateY. */
  protected rowDragFor(item: PalItem): RowDrag {
    const key = `${item.origin.file}:${item.origin.line}`;
    let drag = this.rowDrags.get(key);
    if (!drag) {
      drag = makeRowDrag(
        {
          onDragStart: () => this.onDragStart(item),
          onDragMove: (y, t) => this.onDragMove(y, t),
          onDragEnd: (y, t) => void this.onDragEnd(y, t),
        },
        this.destroyRef,
        this.scrollNative,
      );
      this.rowDrags.set(key, drag);
    }
    return drag;
  }

  /**
   * The finger's content-y while dragging, computed from the drag anchor — NOT from screen
   * coordinates: row content-y (section.y + row.y, each `(layout)` being relative to its
   * direct parent) plus the pan's translationY, plus how far the list auto-scrolled since the
   * drag started. Robust to the end event carrying no absoluteY.
   */
  private fingerContentY(translationY: number): number {
    return this.dragRowContentY() + translationY + (this.contentOffsetY() - this.dragStartOffset());
  }

  private onDragStart(item: PalItem): void {
    const key = `${item.origin.file}:${item.origin.line}`;
    const section = this.sectionRects.get(item.status);
    const row = this.rowRects.get(key);
    this.dragItem.set(item);
    this.hover.set(null);
    this.dragStartOffset.set(this.contentOffsetY());
    this.dragRowContentY.set(section && row ? section.y + row.rect.y : 0);
    this.lastFingerContentY.set(this.dragRowContentY());
  }

  protected onScroll(event: ScrollEvent): void {
    this.contentOffsetY.set(event.nativeEvent.contentOffset.y);
  }

  protected onScrollViewLayout(_event: LayoutEvent): void {
    // Only the content offset matters for the drop geometry; kept for future edge math.
  }

  protected onSectionLayout(status: ReadStatus, event: LayoutEvent): void {
    this.sectionRects.set(status, event.nativeEvent.layout);
    this.rebuildGeoms();
  }

  protected onRowLayout(status: ReadStatus, item: PalItem, event: LayoutEvent): void {
    this.rowRects.set(`${item.origin.file}:${item.origin.line}`, { status, rect: event.nativeEvent.layout });
    this.rebuildGeoms();
  }

  /** Rebuild the sections' geometry (content-y) from the measured layouts; row tops are section.y + row.y. */
  private rebuildGeoms(): void {
    const geoms: SectionGeometry[] = [];
    for (const section of this.sections()) {
      const rect = this.sectionRects.get(section.status);
      if (!rect) continue;
      const itemTops = section.items
        .map((i) => this.rowRects.get(`${i.origin.file}:${i.origin.line}`)?.rect)
        .filter((r): r is Rect => !!r)
        .map((r) => rect.y + r.y);
      geoms.push({ status: section.status, expanded: !this.isCollapsed(section.status), top: rect.y, bottom: rect.y + rect.height, itemTops });
    }
    this.sectionGeoms.set(geoms);
  }

  private onDragMove(absoluteY: number, translationY: number): void {
    const contentY = this.fingerContentY(translationY);
    this.lastFingerContentY.set(contentY);
    this.hover.set(dropTargetAt(this.sectionGeoms(), contentY));
    this.updateAutoScroll(absoluteY);
  }

  /**
   * The drop: the book lands at the hovered index of its own section or of another EXPANDED
   * section — optimistic local update, then MoveItem at that index (same date-tag rules and
   * reorder/move commit messages as the ⋮ menu), the year reloaded when it ends. A drop over
   * no expanded section (a collapsed one) snaps back: nothing is written or committed.
   * The drop position comes from the LAST move (lastFingerContentY), never from the end
   * event's absoluteY, which a pan end event may not carry.
   */
  private async onDragEnd(_absoluteY: number, _translationY: number): Promise<void> {
    const item = this.dragItem();
    this.stopAutoScroll();
    const target = dropTargetAt(this.sectionGeoms(), this.lastFingerContentY());
    this.dragItem.set(null);
    this.hover.set(null);
    if (!item || !target) return;
    const pal = this.current();
    if (pal) this.current.set(applyLocalMoveAt(pal, item, target.status, this.dropIndex(item, target)));
    const outcome = await this.moveItem.move(item, target.status, this.dropIndex(item, target));
    if (!outcome.ok) this.menu.moveError.set(true);
    if (pal) this.current.set(await this.loadHome.palFor(Number(pal.year)));
  }

  /**
   * The index for the move, in the target list WITHOUT the dragged item: the hover index counts
   * every row of the target section (the dragged one included when it is above the finger), so
   * within the same section and the dragged row above the drop point, it is one too high.
   */
  private dropIndex(item: PalItem, target: DropTarget): number {
    if (target.status !== item.status) return target.index;
    const section = this.sectionRects.get(item.status);
    const row = this.rowRects.get(`${item.origin.file}:${item.origin.line}`);
    const draggedTop = section && row ? section.y + row.rect.y : -1;
    return draggedTop >= 0 && draggedTop <= this.lastFingerContentY() ? Math.max(0, target.index - 1) : target.index;
  }

  /** The thick insertion line before row `index` of `status` while it is the hovered drop target. */
  protected insertLineBefore(status: ReadStatus, index: number): boolean {
    const hov = this.hover();
    return !!hov && hov.status === status && hov.index === index;
  }

  /** The insertion line after the last row of `status` when the drop would land at its end. */
  protected insertLineAtEnd(status: ReadStatus, count: number): boolean {
    const hov = this.hover();
    return !!hov && hov.status === status && hov.index === count;
  }

  /** While dragging, a finger resting in the top/bottom EDGE_SCROLL_ZONE scrolls the list. */
  private updateAutoScroll(absoluteY: number): void {
    const height = this.screen.window().height;
    this.scrollDir = absoluteY < EDGE_SCROLL_ZONE ? -1 : absoluteY > height - EDGE_SCROLL_ZONE ? 1 : 0;
    if (this.scrollDir !== 0 && this.scrollTimer === null) {
      this.scrollTimer = setInterval(() => this.autoScrollStep(), SCROLL_INTERVAL_MS);
    } else if (this.scrollDir === 0) {
      this.stopAutoScroll();
    }
  }

  private autoScrollStep(): void {
    if (this.scrollDir === 0) return;
    const next = Math.max(0, this.contentOffsetY() + this.scrollDir * SCROLL_STEP);
    this.contentOffsetY.set(next);
    this.scrollView()?.scrollTo({ y: next, animated: false });
  }

  private stopAutoScroll(): void {
    if (this.scrollTimer !== null) clearInterval(this.scrollTimer);
    this.scrollTimer = null;
    this.scrollDir = 0;
  }

  /**
   * While dragging, the rows at/after the hovered index of the target section shift down by one
   * row height, making room for the dragged book. The dragged row itself follows the finger via
   * its worklet style.
   */
  protected rowShift(item: PalItem): Record<string, unknown> | null {
    const hov = this.hover();
    const drag = this.dragItem();
    if (!hov || !drag || item.status !== hov.status) return null;
    if (item.origin.file === drag.origin.file && item.origin.line === drag.origin.line) return null;
    const section = this.sections().find((s) => s.status === hov.status);
    if (!section) return null;
    const pos = section.items.findIndex((i) => i.origin.file === item.origin.file && i.origin.line === item.origin.line);
    if (pos < hov.index) return null;
    const height = this.rowRects.get(`${item.origin.file}:${item.origin.line}`)?.rect.height ?? 64;
    return { transform: [{ translateY: height }] };
  }

  /** Keyboard padding of the screen's bottom edge — the shared helper (keyboard-padding.ts). */
  protected readonly screenStyle = keyboardScreenPadding(this.keyboard);

  /** Resolved by `palResolver` on the /pal route (routes.ts): the current PAL year's data. */
  protected readonly pal = input.required<PalData>();

  /** Resolved by `palYearsResolver`: the years that have a `<year>.md` file in the repo. */
  protected readonly years = input.required<number[]>();

  /** Collapsed state per status; defaults re-apply on every year change (defaultCollapsed). */
  private readonly collapsed = signal<ReadonlySet<ReadStatus>>(new Set());

  /** The PAL data shown — starts as the resolved current year, changes with the year picker (current-pal.ts). */
  protected readonly current = currentPal(this.pal, null, (pal) => this.collapsed.set(defaultCollapsed(pal)));

  private readonly palData = inject(PalDataStore);

  /**
   * Follow the shared store (a write or a pull elsewhere, e.g. on /home) while the shown year IS
   * the current year — a store reload always carries the current year, so it must not clobber
   * another year picked in the year picker.
   */
  private readonly followStore = effect(() => {
    const data = this.palData.data();
    const shown = this.current();
    if (data && shown && data.year === shown.year) this.current.set(data);
  });

  /** Whether the year dropdown (modal) is open. */
  protected readonly menuOpen = signal(false);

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
      label: this.t(STATUS_KEY[s]),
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
   * The item's started/ended dates as "yyyy-MM-dd -> yyyy-MM-dd" (the tags are stored ISO) —
   * shared with the /search rows (pal-meta.ts).
   */
  protected dates(item: PalItem): string {
    return palDatesLine(item);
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

  /** The "Ajouter un livre" form's state (pal-add-form.ts owns the typed line). */
  protected readonly addBusy = signal(false);
  protected readonly addError = signal(false);

  /**
   * The add form's submit ("Ajouter en haut/bas de la pile"): the typed line joins the TO READ
   * section of the shown year's file at the top or the end (AddItem use case → commit →
   * pull --rebase → push). The new item shows immediately (optimistic local add); when the
   * sync ends the year's PAL is reloaded. A failure reloads the real PAL and shows the error line.
   */
  protected async onAddSubmit(event: AddBookSubmit): Promise<void> {
    const pal = this.current();
    const text = event.text.trim();
    const position = event.position;
    if (!pal || !text || this.addBusy()) return;
    this.addBusy.set(true);
    this.addError.set(false);
    this.current.set(applyLocalAdd(pal, text, position));
    const outcome = await this.addItem.run(Number(pal.year), text, position);
    this.addBusy.set(false);
    if (!outcome.ok) this.addError.set(true);
    this.current.set(await this.loadHome.palFor(Number(pal.year)));
  }

  /**
   * The ⋮ item menu (pal-item-menu.ts): the full menu (fullMenuEntries, the siblings being the
   * item's current section), moves at the top or the bottom of a section, the copy/edit actions,
   * and the shown year's PAL reloaded (palFor) after each move.
   */
  protected readonly menu = useItemMenu(this.moveItem, {
    current: this.current,
    entries: (item) => fullMenuEntries(item, this.sections().find((s) => s.status === item.status)?.items ?? [], this.t),
    reload: (pal) => this.loadHome.palFor(Number(pal.year)),
    onAction: (entry, item) => {
      if (entry.kind === 'copy') void this.copyLine(item);
      else if (entry.kind === 'edit') void this.openEdit(item);
    },
  });

  /**
   * "Copier dans le presse-papier": put the item's raw PAL line (without the leading dash) on
   * the clipboard via the CopyItem use case, then close the menu. No file change, no commit.
   */
  protected async copyLine(item: PalItem): Promise<void> {
    this.menu.closeMenu();
    await this.copyItem.run(item);
  }

  /** The item being edited in the "Modifier" modal, null when closed; its raw line (no dash) as initialText. */
  protected readonly editFor = signal<PalItem | null>(null);
  protected readonly editText = signal('');
  protected readonly editBusy = signal(false);
  protected readonly editError = signal(false);

  /** "Modifier": open the edit modal, its field prefilled with the item's raw PAL line (no dash). */
  protected async openEdit(item: PalItem): Promise<void> {
    this.menu.closeMenu();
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
   * "Enregistrer" of the edit modal (pal-edit-modal.ts owns the edited text): replace the
   * item's line in its PAL file (EditItem → the pending change "<year> - update <new title>"
   * → debounced commit → push). The year's PAL is reloaded when the write ends; a failure
   * shows the error line.
   */
  protected async onEditSave(item: PalItem, rawText: string): Promise<void> {
    const pal = this.current();
    const text = rawText.trim();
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
}
