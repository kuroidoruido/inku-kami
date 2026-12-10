import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect } from '@ng-native/components';
import { greetingAt } from '../../domain/greeting.ts';
import { type PalItem, type ReadStatus, STATUS_TRANSITIONS } from '../../domain/pal.ts';
import { ClockPort } from '../../domain/ports/clock.port.ts';
import { LoadHome, type PalData } from '../../domain/workflows/load-home.ts';
import { MoveItem } from '../../domain/workflows/move-item.ts';
import { DividerComponent } from '../divider.ts';
import { PalDataStore } from '../pal-data.ts';
import { itemBarColor, palMetaLine } from '../pal-meta.ts';
import { STATUS_LABEL } from '../pal-status.ts';

/** The home shows at most this many TO READ items; "Voir plus" opens the full list on /pal. */
const TO_READ_PREVIEW_COUNT = 10;

/** The two collapsible sections of the home, and their status. */
type HomeSection = 'READING' | 'TO_READ';

/**
 * Home screen: the greeting, then the current year's PAL (docs/file-format.md §4) —
 * collapsible "En cours" (READING) and "À lire" (TO READ) sections, each header showing the
 * item count and a ◀/▼ triangle (docs/navigation.md §2.4). "À lire" shows only the first 10
 * items (the header still counts them all); "Voir plus" opens the full year on /pal.
 * Each item row has a ⋮ button opening a menu of the available state transitions
 * ("Déplacer vers <état>", STATUS_TRANSITIONS): the move rewrites the PAL file and syncs.
 */
@Component({
  imports: [DividerComponent, Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect],
  selector: 'app-home',
  styleUrls: ['../styles/pal-sections.css', '../styles/backdrop.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: 24 }">
        <text class="greeting">{{ line() }}</text>
        @if (moveError()) {
          <text class="error" testID="move-error">Le déplacement a échoué, réessaie.</text>
        }
        @if (reading().length > 0) {
          <pressable
            accessibilityRole="button"
            class="section-header"
            [accessibilityLabel]="'En cours, ' + reading().length + ' livres'"
            [accessibilityState]="{ expanded: !isCollapsed('READING') }"
            (press)="toggle('READING')"
          >
            <text class="section-title">En cours</text>
            <view class="section-right">
              <text class="section-count">{{ reading().length }}</text>
              <text class="triangle">{{ isCollapsed('READING') ? '◀' : '▼' }}</text>
            </view>
          </pressable>
          @if (!isCollapsed('READING')) {
            @for (item of reading(); track item.origin.file + ':' + item.origin.line) {
              <view class="item item-row">
                <view class="item-bar" testID="item-bar" [style]="{ backgroundColor: barColor(item) ?? 'transparent' }" />
                <view class="item-body">
                  <text class="item-title">{{ item.title }}</text>
                  <text class="item-meta">{{ meta(item) }}</text>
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
        @if (reading().length > 0 && toRead().length > 0) {
          <app-divider testID="pal-divider" />
        }
        @if (toRead().length > 0) {
          <pressable
            accessibilityRole="button"
            class="section-header"
            [accessibilityLabel]="'À lire, ' + toRead().length + ' livres'"
            [accessibilityState]="{ expanded: !isCollapsed('TO_READ') }"
            (press)="toggle('TO_READ')"
          >
            <text class="section-title">À lire</text>
            <view class="section-right">
              <text class="section-count">{{ toRead().length }}</text>
              <text class="triangle">{{ isCollapsed('TO_READ') ? '◀' : '▼' }}</text>
            </view>
          </pressable>
          @if (!isCollapsed('TO_READ')) {
            @for (item of toReadPreview(); track item.origin.file + ':' + item.origin.line) {
              <view class="item item-row">
                <view class="item-bar" testID="item-bar" [style]="{ backgroundColor: barColor(item) ?? 'transparent' }" />
                <view class="item-body">
                  <text class="item-title">{{ item.title }}</text>
                  <text class="item-meta">{{ meta(item) }}</text>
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
          <pressable accessibilityRole="button" class="more-button" (press)="openAll()">
            <text class="more-label">Voir plus</text>
          </pressable>
        }
      </scroll-view>

      <modal [visible]="menuFor() !== null" transparent animationType="fade" (requestClose)="closeMenu()">
        <pressable class="backdrop" accessibilityRole="button" accessibilityLabel="Fermer" (press)="closeMenu()">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        @if (menuFor(); as item) {
          <view class="menu-card">
            <text class="menu-title">{{ item.title }}</text>
            @for (target of transitionsOf(item); track target) {
              <pressable
                accessibilityRole="button"
                class="menu-item"
                [accessibilityLabel]="'Déplacer vers ' + labelOf(target)"
                (press)="move(item, target)"
              >
                <text class="menu-item-label">Déplacer vers {{ labelOf(target) }}</text>
              </pressable>
            }
          </view>
        }
      </modal>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .greeting { font-size: 28px; font-weight: 700; color: var(--color--text); margin: var(--size--1) 0 28px; }
    .error { color: var(--color--error); font-size: 14px; margin-bottom: var(--size--half); }
    .more-button { align-items: center; margin-top: var(--size--half); margin-bottom: var(--size--half); padding: 14px; border-radius: 10px; background-color: var(--color--secondary); }
    .more-label { color: var(--color--text); font-size: 16px; font-weight: 600; }
    .menu-card {
      position: absolute; top: 30%; left: 24px; right: 24px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
  `,
})
export class HomeComponent {
  private readonly clock = inject(ClockPort);
  private readonly router = inject(Router);
  private readonly loadHome = inject(LoadHome);
  private readonly moveItem = inject(MoveItem);
  private readonly palData = inject(PalDataStore);

  /** Resolved by `usernameResolver` on the /home route (routes.ts). */
  protected readonly username = input.required<string>();

  /** Resolved by `palResolver` on the /home route (routes.ts). */
  protected readonly pal = input.required<PalData>();

  /** The PAL data shown — starts as the resolved one, reloaded after each state move and after each sync. */
  protected readonly current = signal<PalData | null>(null);
  private readonly init = effect(() => {
    if (!this.current()) this.current.set(this.pal());
  });
  // A sync (Sync button, app backgrounded) reloads the PAL through the PalDataStore: the home
  // stays alive in the native stack, so its resolved input alone would go stale.
  private readonly refresh = effect(() => {
    const data = this.palData.data();
    if (data) this.current.set(data);
  });

  /** READING items of the current PAL year's file. */
  protected readonly reading = computed(() => this.current()?.reading ?? []);
  /** TO_READ items of the current PAL year's file. */
  protected readonly toRead = computed(() => this.current()?.toRead ?? []);
  /** The first TO_READ items shown on the home; the header counts them all. */
  protected readonly toReadPreview = computed(() => this.toRead().slice(0, TO_READ_PREVIEW_COUNT));
  /** Both sections start open. */
  private readonly collapsed = signal<ReadonlySet<HomeSection>>(new Set());
  /** `implicitTags.source` from config.json: the source value not worth displaying. */
  private readonly implicitSource = computed(() => this.current()?.implicitSource ?? null);
  /** The item whose ⋮ menu is open, null when the menu is closed. */
  protected readonly menuFor = signal<PalItem | null>(null);
  /** Set when a move fails, cleared on the next attempt. */
  protected readonly moveError = signal(false);

  protected isCollapsed(section: HomeSection): boolean {
    return this.collapsed().has(section);
  }

  protected toggle(section: HomeSection): void {
    const next = new Set(this.collapsed());
    if (next.has(section)) next.delete(section);
    else next.add(section);
    this.collapsed.set(next);
  }

  /** French typography: narrow no-break space before "!". The clock is the ClockPort, so tests fix the time. */
  protected readonly line = computed(() => {
    const name = this.username();
    return `${greetingAt(this.clock.now())}, ${name} !`;
  });

  /**
   * "auteur(s), type, source" — the meta line under a title; empty string when there is
   * none. The source is shown only when it differs from the implicit `source` of
   * config.json's implicitTags. Shared with the full-year screen (pal-meta.ts).
   */
  protected meta(item: PalItem): string {
    return palMetaLine(item, this.implicitSource());
  }

  /** The left bar's color: the colors.type entry of the item's book type, null when none. */
  protected barColor(item: PalItem): string | null {
    return itemBarColor(item, this.current()?.typeColors);
  }

  /** "Voir plus": the full current-year PAL on /pal (docs/navigation.md §2.5). */
  protected openAll(): void {
    void this.router.navigate(['/pal']);
  }

  /** The ⋮ button: open the state-transition menu of this item. */
  protected openMenu(item: PalItem): void {
    this.menuFor.set(item);
  }

  protected closeMenu(): void {
    this.menuFor.set(null);
  }

  /** The available transitions of the item whose menu is open (STATUS_TRANSITIONS). */
  protected transitionsOf(item: PalItem): readonly ReadStatus[] {
    return STATUS_TRANSITIONS[item.status];
  }

  /** French label of a status in the menu (pal-status.ts, shared with /pal). */
  protected labelOf(status: ReadStatus): string {
    return STATUS_LABEL[status];
  }

  /**
   * A "Déplacer vers <état>" menu entry: the item moves visually right away (optimistic local
   * update of the shown PAL), then the file rewrite + commit + pull --rebase + push runs —
   * that network push is what used to be awaited before anything showed. When it ends, the PAL
   * is reloaded (fresh line numbers); on failure the real PAL is reloaded back and the error
   * line shows.
   */
  protected async move(item: PalItem, target: ReadStatus): Promise<void> {
    this.closeMenu();
    this.moveError.set(false);
    this.applyLocalMove(item, target);
    const outcome = await this.moveItem.move(item, target);
    if (!outcome.ok) {
      this.moveError.set(true);
    }
    this.current.set(await this.loadHome.pal());
  }

  /** Optimistic move: the item leaves its status list and lands at the end of the target's. */
  private applyLocalMove(item: PalItem, target: ReadStatus): void {
    const cur = this.current();
    if (!cur) return;
    const isItem = (i: PalItem) => i.origin.file === item.origin.file && i.origin.line === item.origin.line;
    const moved: PalItem = { ...item, status: target };
    const append = (list: PalItem[]) => [...list.filter((i) => !isItem(i)), moved];
    this.current.set({
      ...cur,
      read: target === 'READ' ? append(cur.read) : cur.read.filter((i) => !isItem(i)),
      abandoned: target === 'ABANDONED' ? append(cur.abandoned) : cur.abandoned.filter((i) => !isItem(i)),
      reading: target === 'READING' ? append(cur.reading) : cur.reading.filter((i) => !isItem(i)),
      toRead: target === 'TO_READ' ? append(cur.toRead) : cur.toRead.filter((i) => !isItem(i)),
    });
  }
}
