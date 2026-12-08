import { Component, computed, inject, input } from '@angular/core';
import { SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import { greetingAt } from '../../domain/greeting.ts';
import { PalItem } from '../../domain/pal.ts';
import { ClockPort } from '../../domain/ports/clock.port.ts';
import type { PalData } from '../../domain/workflows/load-home.ts';

/**
 * Home screen: the greeting, then the current year's PAL (docs/file-format.md §4) —
 * "En cours" (READING) and "À lire" (TO READ) sections (docs/navigation.md §2.4).
 */
@Component({
  imports: [SafeAreaView, ScrollView, Text, View],
  selector: 'app-home',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body" [contentContainerStyle]="{ paddingBottom: 24 }">
        <text class="greeting">{{ line() }}</text>
        @if (reading().length > 0) {
          <text class="section-title">En cours</text>
          @for (item of reading(); track item.origin.file + ':' + item.origin.line) {
            <view class="item">
              <text class="item-title">{{ item.title }}</text>
              <text class="item-meta">{{ meta(item) }}</text>
            </view>
          }
        }
        @if (reading().length > 0 && toRead().length > 0) {
          <view class="divider" testID="pal-divider" />
        }
        @if (toRead().length > 0) {
          <text class="section-title">À lire</text>
          @for (item of toRead(); track item.origin.file + ':' + item.origin.line) {
            <view class="item">
              <text class="item-title">{{ item.title }}</text>
              <text class="item-meta">{{ meta(item) }}</text>
            </view>
          }
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .greeting { font-size: 28px; font-weight: 700; color: var(--color--text); margin: var(--size--1) 0 28px; }
    .section-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin: var(--size--1) 0 var(--size--half); }
    .divider { height: 1px; background-color: var(--color--border); margin: 12px 0 0; }
    .item { padding: var(--size--half) 0; }
    .item-title { font-size: 16px; color: var(--color--text); }
    .item-meta { font-size: 13px; color: var(--color--text-muted); }
  `,
})
export class HomeComponent {
  private readonly clock = inject(ClockPort);

  /** Resolved by `usernameResolver` on the /home route (routes.ts). */
  protected readonly username = input.required<string>();

  /** Resolved by `palResolver` on the /home route (routes.ts). */
  protected readonly pal = input.required<PalData>();

  /** READING items of the current PAL year's file. */
  protected readonly reading = computed(() => this.pal().reading);
  /** TO_READ items of the current PAL year's file. */
  protected readonly toRead = computed(() => this.pal().toRead);
  /** `implicitTags.source` from config.json: the source value not worth displaying. */
  private readonly implicitSource = computed(() => this.pal().implicitSource);

  /** French typography: narrow no-break space before "!". The clock is the ClockPort, so tests fix the time. */
  protected readonly line = computed(() => {
    const name = this.username();
    return `${greetingAt(this.clock.now())}, ${name} !`;
  });

  /**
   * "auteur(s), type, source" — the meta line under a title; empty string when there is
   * none. The source is shown only when it differs from the implicit `source` of
   * config.json's implicitTags.
   */
  protected meta(item: PalItem): string {
    const implicit = this.implicitSource();
    const source = item.source && item.source !== implicit ? item.source : '';
    return [item.authors.join(', '), item.type, source].filter((part) => part).join(', ');
  }
}
