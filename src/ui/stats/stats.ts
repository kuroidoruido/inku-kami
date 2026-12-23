import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect } from '@ng-native/components';
import { type MessageKey, Translate, type TranslateParams } from '../../domain/i18n/translate.ts';
import { LoadStats, NO_LABEL_KEYS, type StatsData } from '../../domain/workflows/load-stats.ts';
import { DividerComponent } from '../divider.ts';
import { formatDateDMY } from '../format-date.ts';
import { SCROLL_END_PADDING } from '../layout.ts';
import { PalDataStore } from '../pal-data.ts';
import { BarChartComponent } from './bar-chart.component.ts';
import { DonutComponent } from './donut.component.ts';

/**
 * The /stats screen (openspec/changes/stats-view): an overview of the reading habits as donut
 * charts (type, source, bought-state, language — one titled section each, stacked in the list),
 * for one year or aggregated over all years. First line: the year picker of /pal,
 * right-aligned, plus a "Toutes" entry aggregating every `<year>.md` file. Second line: the shown
 * range's bounds as dd/MM/yyyy (min start / max end in "Toutes" mode). First section: the
 * finished/abandoned counts (no chart — two big numbers split by a vertical bar, bold
 * finished count). Then one section per chart, separated by dividers — the book-type donut
 * (80% of the screen width, ~20% hole) with its legend under it: colored dot, type name,
 * `(pct% / count livres)`.
 */
@Component({
  imports: [BarChartComponent, DividerComponent, DonutComponent, Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect],
  selector: 'app-stats',
  styleUrls: ['../styles/backdrop.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" [contentContainerStyle]="{ paddingBottom: SCROLL_END_PADDING }">
        <view class="topbar">
          <pressable
            accessibilityRole="button"
            class="year-picker"
            [accessibilityLabel]="t('common.yearPickerLabel', { value: label() })"
            (press)="menuOpen.set(true)"
          >
            <text class="year">{{ label() }} ▼</text>
          </pressable>
        </view>
        <view class="year-bounds">
          <text class="year-bound">{{ t('pal.bounds.start', { date: startLabel() }) }}</text>
          <text class="year-bound">{{ t('pal.bounds.end', { date: endLabel() }) }}</text>
        </view>

        <app-divider testID="stats-divider" />
        <view class="section counts" testID="stats-counts-section">
          <view class="count-half" testID="count-read">
            <text class="count-label">{{ t('stats.counts.read') }}</text>
            <text class="count-number" [style.fontWeight]="700" testID="count-read-number">{{ current()?.readCount ?? 0 }}</text>
          </view>
          <view class="count-bar" testID="count-bar" />
          <view class="count-half" testID="count-abandoned">
            <text class="count-label">{{ t('stats.counts.abandoned') }}</text>
            <text class="count-number" [style.fontWeight]="400" testID="count-abandoned-number">{{ current()?.abandonedCount ?? 0 }}</text>
          </view>
        </view>
        @for (sec of chartSections(); track sec.testID) {
          <app-divider testID="stats-divider" />
          <view class="section" [testID]="sec.testID">
            <text class="section-title">{{ sec.title }}</text>
            <app-donut [types]="sec.slices" [total]="current()?.total ?? 0" />
            <view class="legend">
              @for (row of sec.legend; track row.label) {
                <view class="legend-row" [testID]="'legend-' + row.label">
                  <view class="legend-dot" [style]="{ backgroundColor: row.color }" />
                  <text class="legend-label">{{ row.label }} ({{ row.pct }}% / {{ t('stats.legend.books', { count: row.count }) }})</text>
                </view>
              }
            </view>
          </view>
        }
        @if (current()?.scope === 'all') {
          <app-divider testID="stats-divider" />
          <view class="section" testID="stats-per-year-section">
            <text class="section-title">{{ t('stats.perYear') }}</text>
            <app-bar-chart [groups]="yearGroups()" />
          </view>
        } @else {
          <app-divider testID="stats-divider" />
          <view class="section" testID="stats-per-month-section">
            <text class="section-title">{{ t('stats.perMonth') }}</text>
            <app-bar-chart [groups]="monthGroups()" [hideZero]="true" />
          </view>
        }
      </scroll-view>

      <modal [visible]="menuOpen()" transparent animationType="fade" (requestClose)="menuOpen.set(false)">
        <pressable class="backdrop" accessibilityRole="button" [accessibilityLabel]="t('common.close')" (press)="menuOpen.set(false)">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        <view class="menu-card">
          <text class="menu-title">{{ t('common.year') }}</text>
          <pressable
            accessibilityRole="button"
            class="menu-item"
            [accessibilityLabel]="t('stats.allYears')"
            [accessibilityState]="{ selected: current()?.scope === 'all' }"
            (press)="select('all')"
          >
            <text class="menu-item-label">{{ t('stats.allYears') }}</text>
          </pressable>
          @for (y of years(); track y) {
            <pressable
              accessibilityRole="button"
              class="menu-item"
              [accessibilityLabel]="t('common.yearEntryLabel', { value: y })"
              [accessibilityState]="{ selected: current()?.scope === y }"
              (press)="select(y)"
            >
              <text class="menu-item-label">{{ y }}</text>
            </pressable>
          }
        </view>
      </modal>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .topbar { flex-direction: row; align-items: center; justify-content: flex-end; margin-bottom: var(--size--half); }
    .year { font-size: 18px; font-weight: 700; color: var(--color--text); }
    .year-picker { padding: var(--size--half); }
    .year-bounds { flex-direction: row; justify-content: space-between; margin-bottom: var(--size--half); }
    .year-bound { font-size: 14px; color: var(--color--text-muted); }
    .section { align-items: center; padding-top: var(--size--1); }
    /* Chart-section title ("Type", "Source", …): the shared section-title style of /pal. */
    .section-title { align-self: stretch; font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: var(--size--half); }
    .counts { flex-direction: row; align-items: stretch; align-self: stretch; padding-top: var(--size--1); }
    .count-half { flex: 1; align-items: center; justify-content: center; gap: 4px; }
    .count-bar { width: 2px; background-color: var(--color--border-strong); }
    /* Labels in the plain small style of the authors line on /pal (.item-meta: 13px muted). */
    .count-label { font-size: 13px; color: var(--color--text-muted); }
    /* The numbers are large so they fill the section; only the finished count is bold. */
    .count-number { font-size: 40px; color: var(--color--text); }
    .legend { align-self: stretch; margin-top: var(--size--1); gap: 6px; }
    .legend-row { flex-direction: row; align-items: center; gap: 8px; }
    .legend-dot { width: 12px; height: 12px; border-radius: 6px; }
    .legend-label { font-size: 15px; color: var(--color--text); }
    .menu-card {
      position: absolute; top: 72px; right: 24px; min-width: 140px;
      gap: 4px; padding: 12px; border-radius: 14px;
      background-color: var(--color--surface);
      border: 1px solid var(--color--border-strong);
    }
    .menu-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: 8px; }
    .menu-item { padding: 10px; border-radius: 8px; }
    .menu-item-label { font-size: 16px; color: var(--color--text); }
  `,
})
export class StatsComponent {
  private readonly i18n = inject(Translate);
  /** Template delegate for the domain Translate service. */
  protected readonly t = (key: MessageKey, params?: TranslateParams): string => this.i18n.t(key, params);
  private readonly loadStats = inject(LoadStats);
  /** Template alias for the shared scroll end padding. */
  protected readonly SCROLL_END_PADDING = SCROLL_END_PADDING;
  private readonly palData = inject(PalDataStore);

  /** Resolved by `statsYearsResolver` on the /stats route (routes.ts). */
  protected readonly years = input.required<number[]>();

  /** Resolved by `statsResolver`: the initial (most recent year) stats. */
  protected readonly stats = input.required<StatsData>();

  /** The shown stats — starts as the resolved one, changes with the year picker. */
  protected readonly current = signal<StatsData | null>(null);

  /** Seeds `current` with the resolved stats once the input is available (as current-pal.ts). */
  private readonly seed = effect(() => {
    if (!this.current()) this.current.set(this.stats());
  });

  /**
   * Follow the shared store: after any write or pull (RefreshPort → PalDataStore), recompute the
   * shown scope's stats at once — a book moved to READ elsewhere is counted as finished here,
   * without re-navigating. The scope is read untracked so setting `current` does not re-trigger.
   */
  private readonly followStore = effect(() => {
    const data = this.palData.data();
    if (!data) return;
    const scope = untracked(() => this.current()?.scope ?? this.stats().scope);
    void this.loadStats.statsFor(scope).then((s) => this.current.set(s));
  });

  /** Whether the year dropdown (modal) is open. */
  protected readonly menuOpen = signal(false);

  /** The picker's label: the year, or the translated "all years" in all-mode. */
  protected readonly label = computed(() => (this.current()?.scope === 'all' ? this.t('stats.allYears') : `${this.current()?.scope ?? ''}`));

  /** A slice label that is a "(sans …)" message key is translated; real tag values pass through. */
  private displayLabel(label: string): string {
    return NO_LABEL_KEYS.has(label) ? this.t(label as MessageKey) : label;
  }

  /** The shown range's start, "dd/MM/yyyy" (min startOfYear in all-mode). */
  protected readonly startLabel = computed(() => {
    const c = this.current();
    return c ? formatDateDMY(c.startOfYear) : '';
  });

  /** The shown range's end, "dd/MM/yyyy" (max endOfYear in all-mode). */
  protected readonly endLabel = computed(() => {
    const c = this.current();
    return c ? formatDateDMY(c.endOfYear) : '';
  });

  /**
   * The chart sections, stacked in the scroll list: one per distributable group (type, source,
   * bought-state, language), each with its title (the Settings color-group label), its donut
   * slices and its legend rows. The counts section above them has no title.
   */
  protected readonly chartSections = computed(() => {
    const c = this.current();
    if (!c) return [];
    const groups: { title: string; testID: string; rows: { label: string; count: number; color: string }[] }[] = [
      {
        title: this.t('colors.group.type'),
        testID: 'stats-type-section',
        rows: c.types.map((t) => ({ label: this.displayLabel(t.type), count: t.count, color: t.color })),
      },
      { title: this.t('colors.group.source'), testID: 'stats-source-section', rows: c.sources.map((r) => ({ ...r, label: this.displayLabel(r.label) })) },
      {
        title: this.t('colors.group.boughtState'),
        testID: 'stats-bought-state-section',
        rows: c.boughtStates.map((r) => ({ ...r, label: this.displayLabel(r.label) })),
      },
      { title: this.t('colors.group.language'), testID: 'stats-language-section', rows: c.languages.map((r) => ({ ...r, label: this.displayLabel(r.label) })) },
    ];
    return groups.map((g) => ({
      ...g,
      slices: g.rows.map((r) => ({ type: r.label, count: r.count, color: r.color })),
      legend: c.total === 0 ? [] : g.rows.map((r) => ({ ...r, pct: Math.round((r.count / c.total) * 100) })),
    }));
  });

  /** The year picker: show the chosen year's stats, or all years for "Toutes". */
  protected async select(scope: number | 'all'): Promise<void> {
    this.menuOpen.set(false);
    this.current.set(await this.loadStats.statsFor(scope));
  }

  /** "Lus par an" (all-mode): one bar group per year of `perYear`. */
  protected readonly yearGroups = computed(() =>
    (this.current()?.perYear ?? []).map((y) => ({ key: `${y.year}`, label: `${y.year}`, read: y.read, abandoned: y.abandoned })),
  );

  /** "Par mois" (year mode): one bar group per month of `perMonth`, labeled with the month's message key resolved through Translate. */
  protected readonly monthGroups = computed(() =>
    (this.current()?.perMonth ?? []).map((m) => ({
      key: `${m.year}-${String(m.month).padStart(2, '0')}`,
      label: this.t(m.label as MessageKey),
      read: m.read,
      abandoned: m.abandoned,
    })),
  );
}
