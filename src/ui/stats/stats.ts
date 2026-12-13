import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect } from '@ng-native/components';
import { LoadStats, type StatsData } from '../../domain/workflows/load-stats.ts';
import { DividerComponent } from '../divider.ts';
import { formatDateDMY } from '../format-date.ts';
import { PalDataStore } from '../pal-data.ts';
import { DonutComponent } from './donut.component.ts';

/**
 * The /stats screen (openspec/changes/stats-view): an overview of the reading habits as donut
 * charts, for one year or aggregated over all years. First line: the year picker of /pal,
 * right-aligned, plus a "Toutes" entry aggregating every `<year>.md` file. Second line: the shown
 * range's bounds as dd/MM/yyyy (min start / max end in "Toutes" mode). First section: the
 * finished/abandoned counts (no chart — two big numbers split by a vertical bar, bold
 * finished count). Then one section per chart, separated by dividers — the book-type donut
 * (80% of the screen width, ~20% hole) with its legend under it: colored dot, type name,
 * `(pct% / count livres)`.
 */
@Component({
  imports: [DividerComponent, DonutComponent, Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect],
  selector: 'app-stats',
  styleUrls: ['../styles/backdrop.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" [contentContainerStyle]="{ paddingBottom: 24 }">
        <view class="topbar">
          <pressable
            accessibilityRole="button"
            class="year-picker"
            [accessibilityLabel]="'Année : ' + label()"
            (press)="menuOpen.set(true)"
          >
            <text class="year">{{ label() }} ▼</text>
          </pressable>
        </view>
        <view class="year-bounds">
          <text class="year-bound">Début : {{ startLabel() }}</text>
          <text class="year-bound">Fin : {{ endLabel() }}</text>
        </view>

        <app-divider testID="stats-divider" />
        <view class="section counts" testID="stats-counts-section">
          <view class="count-half" testID="count-read">
            <text class="count-label">livres finis</text>
            <text class="count-number" [style.fontWeight]="700" testID="count-read-number">{{ current()?.readCount ?? 0 }}</text>
          </view>
          <view class="count-bar" testID="count-bar" />
          <view class="count-half" testID="count-abandoned">
            <text class="count-label">livres abandonnés</text>
            <text class="count-number" [style.fontWeight]="400" testID="count-abandoned-number">{{ current()?.abandonedCount ?? 0 }}</text>
          </view>
        </view>
        <app-divider testID="stats-divider" />
        <view class="section" testID="stats-type-section">
          <app-donut [types]="current()?.types ?? []" [total]="current()?.total ?? 0" />
          <view class="legend">
            @for (row of legend(); track row.type) {
              <view class="legend-row" [testID]="'legend-' + row.type">
                <view class="legend-dot" [style]="{ backgroundColor: row.color }" />
                <text class="legend-label">{{ row.type }} ({{ row.pct }}% / {{ row.count }} {{ row.count === 1 ? 'livre' : 'livres' }})</text>
              </view>
            }
          </view>
        </view>
      </scroll-view>

      <modal [visible]="menuOpen()" transparent animationType="fade" (requestClose)="menuOpen.set(false)">
        <pressable class="backdrop" accessibilityRole="button" accessibilityLabel="Fermer" (press)="menuOpen.set(false)">
          <visual-effect class="backdrop-blur" material="menu" blendingMode="within-window" state="active" />
        </pressable>
        <view class="menu-card">
          <text class="menu-title">Année</text>
          <pressable
            accessibilityRole="button"
            class="menu-item"
            accessibilityLabel="Toutes"
            [accessibilityState]="{ selected: current()?.scope === 'all' }"
            (press)="select('all')"
          >
            <text class="menu-item-label">Toutes</text>
          </pressable>
          @for (y of years(); track y) {
            <pressable
              accessibilityRole="button"
              class="menu-item"
              [accessibilityLabel]="'Année ' + y"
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
  private readonly loadStats = inject(LoadStats);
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

  /** The picker's label: the year, or "Toutes" in all-mode. */
  protected readonly label = computed(() => (this.current()?.scope === 'all' ? 'Toutes' : `${this.current()?.scope ?? ''}`));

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

  /** The legend rows: one per type — dot color, name, percentage of the scope, count. */
  protected readonly legend = computed(() => {
    const c = this.current();
    if (!c || c.total === 0) return [];
    return c.types.map((t) => ({ ...t, pct: Math.round((t.count / c.total) * 100) }));
  });

  /** The year picker: show the chosen year's stats, or all years for "Toutes". */
  protected async select(scope: number | 'all'): Promise<void> {
    this.menuOpen.set(false);
    this.current.set(await this.loadStats.statsFor(scope));
  }
}
