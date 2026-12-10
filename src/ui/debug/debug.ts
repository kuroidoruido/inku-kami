import { Component, computed, input, signal } from '@angular/core';
import { Pressable, SafeAreaView, ScrollView, Text, View } from '@ng-native/components';
import type { CommitLine, IntrospectResult } from '../../domain/workflows/introspect.ts';
import { formatDateTime } from '../format-date.ts';

/** The commits section shows this many commits at first; the button reveals 10 more each time. */
const COMMITS_PAGE = 10;

/**
 * The debug view (`/debug`, reached from the Settings' développeur section when debug mode is
 * on): the raw `tree`-like listing of the directory the app works in inside the repo (the
 * connection's rootPath), then a "Commits" section with the commits touching that directory
 * (short hash + full message, every line of a multi-line message on its own bold line),
 * 10 at a time — "Voir 10 commits de plus" appends 10 more until the
 * beginning of the history. Unpushed commits get an orange hash; when write actions are waiting
 * for the debounced commit, a blue pseudo-commit ("------  pending") sits at the top of the
 * list, its message lines being exactly the pending actions (the future commit's message).
 * A last "Config" section shows the raw `<root>/config.json` source, unhighlighted.
 * A normal tab route, so the navigation bar stays visible.
 */
@Component({
  imports: [Pressable, SafeAreaView, ScrollView, Text, View],
  selector: 'app-debug',
  template: `
    <safe-area-view class="screen" [edges]="{ bottom: 'off' }">
      <scroll-view class="body">
        <text class="title">Dépôt : {{ tree().root }}</text>
        @for (line of tree().lines; track $index) {
          <text class="tree-line">{{ line }}</text>
        }
        <view class="divider" />
        <text class="section-title">Commits ({{ tree().commits.length }})</text>
        @if (tree().pendingMessages.length > 0) {
          <view class="commit">
            <text class="commit-head commit-pending">------  pending</text>
            @for (line of tree().pendingMessages; track $index) {
              <text class="commit-msg commit-pending">{{ line }}</text>
            }
          </view>
        }
        @for (c of visibleCommits(); track c.hash + c.message) {
          <view class="commit">
            <text class="commit-head" [class.commit-head-unpushed]="!c.pushed">{{ c.hash }}  {{ formatAt(c.at) }}{{ c.pushed ? '' : '  (local)' }}</text>
            @for (line of messageLines(c); track $index) {
              <text class="commit-msg">{{ line }}</text>
            }
          </view>
        }
        @if (hasMoreCommits()) {
          <pressable accessibilityRole="button" class="more-button" (press)="showMoreCommits()">
            <text class="more-label">Voir 10 commits de plus</text>
          </pressable>
        }
        <view class="divider" />
        <text class="section-title">Config</text>
        @if (tree().config !== null) {
          <text class="config-raw" testID="debug-config">{{ tree().config }}</text>
        } @else {
          <text class="tree-line">config.json absent</text>
        }
      </scroll-view>
    </safe-area-view>
  `,
  styles: `
    :host { flex: 1; }
    .screen { flex: 1; background-color: var(--color--bg); }
    .body { flex: 1; padding: 24px; }
    .title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: var(--size--1); }
    .tree-line { font-size: 14px; color: var(--color--text); }
    .divider { height: 1px; background-color: var(--color--border); margin: var(--size--1) 0; }
    .section-title { font-size: 18px; font-weight: 700; color: var(--color--text); margin-bottom: var(--size--half); }
    .commit { padding: 4px 0; }
    .commit-head { font-size: 14px; color: var(--color--text); }
    .commit-head-unpushed { color: var(--color--warning); }
    .commit-pending { color: var(--color--primary); }
    .commit-msg { font-size: 14px; font-weight: 700; color: var(--color--text); }
    /* The raw config.json, as in a <pre><code>: plain text, no highlighting. */
    .config-raw { font-size: 12px; color: var(--color--text-muted); }
    .more-button { align-items: center; margin-top: var(--size--half); margin-bottom: var(--size--half); padding: 14px; border-radius: 10px; background-color: var(--color--secondary); }
    .more-label { color: var(--color--text); font-size: 16px; font-weight: 600; }
  `,
})
export class DebugComponent {
  /** Resolved by `debugTreeResolver` on the /debug route (routes.ts). */
  protected readonly tree = input.required<IntrospectResult>();

  /** How many commits are shown; "Voir 10 commits de plus" adds COMMITS_PAGE. */
  private readonly visibleCount = signal(COMMITS_PAGE);

  /** The commits currently shown (the first `visibleCount` of the history). */
  protected readonly visibleCommits = computed(() => this.tree().commits.slice(0, this.visibleCount()));

  /** Whether older commits remain beyond the shown ones (the button hides at the beginning of history). */
  protected readonly hasMoreCommits = computed(() => this.visibleCount() < this.tree().commits.length);

  protected showMoreCommits(): void {
    this.visibleCount.update((n) => n + COMMITS_PAGE);
  }

  /** The commit message's lines — multi-line messages (one line per action) are all shown. */
  protected messageLines(c: CommitLine): string[] {
    return c.message.split('\n');
  }

  /** The commit's date as "yyyy-MM-dd HH:mm" (format-date.ts, shared with /settings). */
  protected formatAt(atMs: number): string {
    return formatDateTime(new Date(atMs));
  }
}
