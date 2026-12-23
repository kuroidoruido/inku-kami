import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Pressable, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import { greetingAt } from '../../domain/greeting.ts';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import type { PalItem } from '../../domain/pal.ts';
import { ClockPort } from '../../domain/ports/clock.port.ts';
import { LoadHome, type PalData } from '../../domain/workflows/load-home.ts';
import { MoveItem } from '../../domain/workflows/move-item.ts';
import { currentPal } from '../current-pal.ts';
import { DividerComponent } from '../divider.ts';
import { SCROLL_END_PADDING } from '../layout.ts';
import { PalDataStore } from '../pal-data.ts';
import { useItemMenu } from '../pal-item-menu.ts';
import { PalItemRowComponent } from '../pal-item-row.ts';
import { ItemMenuComponent, transitionsMenuEntries } from '../pal-menu.ts';
import { itemBarColor, palMetaLine } from '../pal-meta.ts';
import { STATUS_KEY } from '../pal-status.ts';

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
  imports: [DividerComponent, ItemMenuComponent, PalItemRowComponent, Pressable, SafeAreaView, ScrollView, Text, View],
  selector: 'app-home',
  styleUrls: ['../styles/pal-sections.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }">
        <text class="greeting">{{ line() }}</text>
        <pressable
          accessibilityRole="button"
          class="search-button"
          testID="search-button"
          [accessibilityLabel]="t('home.searchButtonLabel')"
          (press)="goSearch()"
        >
          <text class="search-icon">🔍</text>
        </pressable>
        @if (menu.moveError()) {
          <text class="error" testID="move-error">{{ t('common.moveError') }}</text>
        }
        @if (reading().length > 0) {
          <pressable
            accessibilityRole="button"
            class="section-header"
            [accessibilityLabel]="t('home.section.readingCount', { count: reading().length })"
            [accessibilityState]="{ expanded: !isCollapsed('READING') }"
            (press)="toggle('READING')"
          >
            <text class="section-title">{{ t(STATUS_KEY.READING) }}</text>
            <view class="section-right">
              <text class="section-count">{{ reading().length }}</text>
              <text class="triangle">{{ isCollapsed('READING') ? '◀' : '▼' }}</text>
            </view>
          </pressable>
          @if (!isCollapsed('READING')) {
            @for (item of reading(); track item.origin.file + ':' + item.origin.line) {
              <app-pal-item-row [item]="item" [meta]="meta(item)" [barColor]="barColor(item)" (actions)="menu.openMenu($event)" />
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
            [accessibilityLabel]="t('home.section.toReadCount', { count: toRead().length })"
            [accessibilityState]="{ expanded: !isCollapsed('TO_READ') }"
            (press)="toggle('TO_READ')"
          >
            <text class="section-title">{{ t(STATUS_KEY.TO_READ) }}</text>
            <view class="section-right">
              <text class="section-count">{{ toRead().length }}</text>
              <text class="triangle">{{ isCollapsed('TO_READ') ? '◀' : '▼' }}</text>
            </view>
          </pressable>
          @if (!isCollapsed('TO_READ')) {
            @for (item of toReadPreview(); track item.origin.file + ':' + item.origin.line) {
              <app-pal-item-row [item]="item" [meta]="meta(item)" [barColor]="barColor(item)" (actions)="menu.openMenu($event)" />
            }
          }
          <pressable accessibilityRole="button" class="more-button" (press)="openAll()">
            <text class="more-label">{{ t('home.seeMore') }}</text>
          </pressable>
        }
      </scroll-view>

      <app-item-menu [item]="menu.menuFor()" [entries]="menu.menuEntries()" (picked)="menu.onPicked($event)" (dismissed)="menu.closeMenu()" />
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .greeting { font-size: 28px; font-weight: 700; color: var(--color--text); margin: var(--size--1) 0 16px; }
    .search-button {
      width: 44px; height: 44px; border-radius: 22px; margin-bottom: 28px;
      align-self: flex-end;
      align-items: center; justify-content: center; background-color: var(--color--secondary);
    }
    .search-icon { font-size: 20px; }
    .error { color: var(--color--error); font-size: 14px; margin-bottom: var(--size--half); }
    .more-button { align-items: center; margin-top: var(--size--half); margin-bottom: var(--size--half); padding: 14px; border-radius: 10px; background-color: var(--color--secondary); }
    .more-label { color: var(--color--text); font-size: 16px; font-weight: 600; }
  `,
})
export class HomeComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  /** Template alias for the status message keys. */
  protected readonly STATUS_KEY = STATUS_KEY;
  private readonly clock = inject(ClockPort);
  /** Template alias for the shared scroll end padding. */
  protected readonly SCROLL_END_PADDING = SCROLL_END_PADDING;
  private readonly router = inject(Router);
  private readonly loadHome = inject(LoadHome);
  private readonly moveItem = inject(MoveItem);
  private readonly palData = inject(PalDataStore);

  /** Resolved by `usernameResolver` on the /home route (routes.ts). */
  protected readonly username = input.required<string>();

  /** Resolved by `palResolver` on the /home route (routes.ts). */
  protected readonly pal = input.required<PalData>();

  /**
   * The PAL data shown — starts as the resolved one, reloaded after each state move and after
   * each sync (current-pal.ts: a sync reloads the PAL through the PalDataStore, and the home
   * stays alive in the native stack, so its resolved input alone would go stale).
   */
  protected readonly current = currentPal(this.pal, this.palData);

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
  /**
   * The ⋮ item menu (pal-item-menu.ts): on the home the entries are the state transitions only,
   * every move lands at the bottom of the target section, and the PAL is reloaded through
   * LoadHome.pal() after the move.
   */
  protected readonly menu = useItemMenu(this.moveItem, {
    current: this.current,
    entries: (item) => transitionsMenuEntries(item, this.t),
    reload: () => this.loadHome.pal(),
  });

  protected isCollapsed(section: HomeSection): boolean {
    return this.collapsed().has(section);
  }

  protected toggle(section: HomeSection): void {
    const next = new Set(this.collapsed());
    if (next.has(section)) next.delete(section);
    else next.add(section);
    this.collapsed.set(next);
  }

  /** The greeting line: the domain greeting key resolved through Translate ("{greeting}, {name} !"). */
  protected readonly line = computed(() => {
    const name = this.username();
    return this.t('home.greeting', { greeting: this.t(greetingAt(this.clock.now())), name });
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

  /** The 🔍 button: the book search over all years. */
  protected goSearch(): void {
    void this.router.navigate(['/search']);
  }
}
