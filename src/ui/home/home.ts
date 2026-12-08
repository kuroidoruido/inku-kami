import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Pressable, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import { greetingAt } from '../../domain/greeting.ts';
import type { PalItem } from '../../domain/pal.ts';
import { ClockPort } from '../../domain/ports/clock.port.ts';
import type { PalData } from '../../domain/workflows/load-home.ts';
import { palMetaLine } from '../pal-meta.ts';

/** The home shows at most this many TO READ items; "Voir plus" opens the full list on /pal. */
const TO_READ_PREVIEW_COUNT = 10;

/** The two collapsible sections of the home, and their status. */
type HomeSection = 'READING' | 'TO_READ';

/**
 * Home screen: the greeting, then the current year's PAL (docs/file-format.md §4) —
 * collapsible "En cours" (READING) and "À lire" (TO READ) sections, each header showing the
 * item count and a ◀/▼ triangle (docs/navigation.md §2.4). "À lire" shows only the first 10
 * items (the header still counts them all); "Voir plus" opens the full year on /pal.
 */
@Component({
  imports: [Pressable, SafeAreaView, ScrollView, Text, View],
  selector: 'app-home',
  styleUrls: ['../styles/pal-sections.css'],
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: 24 }">
        <text class="greeting">{{ line() }}</text>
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
              <view class="item">
                <text class="item-title">{{ item.title }}</text>
                <text class="item-meta">{{ meta(item) }}</text>
              </view>
            }
          }
        }
        @if (reading().length > 0 && toRead().length > 0) {
          <view class="divider" testID="pal-divider" />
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
              <view class="item">
                <text class="item-title">{{ item.title }}</text>
                <text class="item-meta">{{ meta(item) }}</text>
              </view>
            }
          }
          <pressable accessibilityRole="button" class="more-button" (press)="openAll()">
            <text class="more-label">Voir plus</text>
          </pressable>
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .greeting { font-size: 28px; font-weight: 700; color: var(--color--text); margin: var(--size--1) 0 28px; }
    .more-button { align-items: center; margin-top: var(--size--half); margin-bottom: var(--size--half); padding: 14px; border-radius: 10px; background-color: var(--color--secondary); }
    .more-label { color: var(--color--text); font-size: 16px; font-weight: 600; }
  `,
})
export class HomeComponent {
  private readonly clock = inject(ClockPort);
  private readonly router = inject(Router);

  /** Resolved by `usernameResolver` on the /home route (routes.ts). */
  protected readonly username = input.required<string>();

  /** Resolved by `palResolver` on the /home route (routes.ts). */
  protected readonly pal = input.required<PalData>();

  /** READING items of the current PAL year's file. */
  protected readonly reading = computed(() => this.pal().reading);
  /** TO_READ items of the current PAL year's file. */
  protected readonly toRead = computed(() => this.pal().toRead);
  /** The first TO_READ items shown on the home; the header counts them all. */
  protected readonly toReadPreview = computed(() => this.toRead().slice(0, TO_READ_PREVIEW_COUNT));
  /** Both sections start open. */
  private readonly collapsed = signal<ReadonlySet<HomeSection>>(new Set());
  /** `implicitTags.source` from config.json: the source value not worth displaying. */
  private readonly implicitSource = computed(() => this.pal().implicitSource);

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

  /** "Voir plus": the full current-year PAL on /pal (docs/navigation.md §2.5). */
  protected openAll(): void {
    void this.router.navigate(['/pal']);
  }
}
