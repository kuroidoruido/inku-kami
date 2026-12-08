import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect } from '@ng-native/components';
import type { PalItem, ReadStatus } from '../../domain/pal.ts';
import { LoadHome, type PalData } from '../../domain/workflows/load-home.ts';
import { palMetaLine } from '../pal-meta.ts';

/** One collapsible section of the full-year view: a status, its French label, its items. */
interface PalSection {
  readonly status: ReadStatus;
  readonly label: string;
  readonly items: PalItem[];
}

/** French section labels, in display order: finis, abandonnés, en cours, à lire. */
const SECTIONS: readonly { status: ReadStatus; label: string }[] = [
  { status: 'READ', label: 'Finis' },
  { status: 'ABANDONED', label: 'Abandonnés' },
  { status: 'READING', label: 'En cours' },
  { status: 'TO_READ', label: 'À lire' },
];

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
 * shows that year's full PAL.
 */
@Component({
  imports: [Modal, Pressable, SafeAreaView, ScrollView, Text, View, VisualEffect],
  selector: 'app-pal-year',
  styleUrls: ['../styles/pal-sections.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: 24 }">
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
        @for (section of sections(); track section.status) {
          @if (!$first) {
            <view class="divider" testID="pal-section-divider" />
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
              <view class="item">
                <text class="item-title">{{ item.title }}</text>
                <text class="item-meta">{{ meta(item) }}</text>
              </view>
            }
          }
        }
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
    .backdrop { position: absolute; top: 0; left: 0; right: 0; bottom: 0; }
    .backdrop-blur { flex: 1; background-color: rgba(16, 16, 20, 0.45); }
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
export class PalYearComponent {
  private readonly router = inject(Router);
  private readonly loadHome = inject(LoadHome);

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
    return SECTIONS.filter((s) => byStatus[s.status].length > 0).map((s) => ({
      status: s.status,
      label: s.label,
      items: byStatus[s.status],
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

  /** The round back button: back to /home. */
  protected goBack(): void {
    void this.router.navigate(['/home']);
  }
}
