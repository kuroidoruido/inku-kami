import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Pressable, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import type { PalItem, ReadStatus } from '../../domain/pal.ts';
import type { PalData } from '../../domain/workflows/load-home.ts';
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

/** Finis and abandonnés start collapsed; en cours and à lire start open. */
const COLLAPSED_BY_DEFAULT: ReadonlySet<ReadStatus> = new Set(['READ', 'ABANDONED']);

/**
 * The full current-year PAL (docs/navigation.md §2.5), reached from the home's "Voir plus"
 * button: one collapsible section per status — finis and abandonnés collapsed by default —
 * each header showing the item count and a triangle (◀ collapsed, ▼ open). The top bar has
 * a round back button (accessibility label "Retour") to /home and the PAL year (the file
 * name without .md) on the right.
 */
@Component({
  imports: [Pressable, SafeAreaView, ScrollView, Text, View],
  selector: 'app-pal-year',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: 24 }">
        <view class="topbar">
          <pressable accessibilityRole="button" accessibilityLabel="Retour" class="back-button" (press)="goBack()">
            <text class="back-arrow">←</text>
          </pressable>
          <text class="year">{{ pal().year }}</text>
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
    .section-header {
      flex-direction: row; align-items: center; justify-content: space-between;
      padding: var(--size--half) 0;
    }
    .section-title { font-size: 18px; font-weight: 700; color: var(--color--text); }
    .section-right { flex-direction: row; align-items: center; gap: 6px; }
    .section-count { font-size: 15px; color: var(--color--text-muted); }
    .triangle { font-size: 12px; color: var(--color--text-muted); }
    .item { padding: var(--size--half) 0; }
    .item-title { font-size: 16px; color: var(--color--text); }
    .item-meta { font-size: 13px; color: var(--color--text-muted); }
  `,
})
export class PalYearComponent {
  private readonly router = inject(Router);

  /** Resolved by `palResolver` on the /pal route (routes.ts). */
  protected readonly pal = input.required<PalData>();

  /** Collapsed state per status; finis and abandonnés start collapsed. */
  private readonly collapsed = signal<ReadonlySet<ReadStatus>>(COLLAPSED_BY_DEFAULT);

  /** The year's non-empty sections, in display order. */
  protected readonly sections = computed<PalSection[]>(() => {
    const pal = this.pal();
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
    return palMetaLine(item, this.pal().implicitSource);
  }

  /** The round back button: back to /home. */
  protected goBack(): void {
    void this.router.navigate(['/home']);
  }
}
