import { Injectable, inject, signal } from '@angular/core';
import type { SyncNowOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { CommitAndSync } from './commit-and-sync.ts';
import { Sync } from './sync.ts';

/** A write action schedules the commit this long after the LAST action (debounced). */
const COMMIT_DEBOUNCE_MS = 20_000;

/** A commit schedules the push this long after the LAST commit (debounced). Push and commit are decoupled. */
const PUSH_DEBOUNCE_MS = 60_000;

/**
 * Local-first write scheduling (docs/navigation.md §2.7): write actions (add/move/reorder)
 * only RECORD their message — the PAL file is already written locally, so the UI is instant.
 *
 * - The commit is debounced 20 s: one commit per burst of actions, its message being the
 *   list of the actions' messages (one line each, commit-message.ts).
 * - The push is debounced 1 min after the last commit, decoupled from the commit: unpushed
 *   commits can sit locally for a while (offline-first).
 * - `flush()` — app hidden/closed/asleep (AppState in ui/app.ts) and startup — commits NOW,
 *   ignoring the debounce, then tries to push once. If the push fails (network), the commits
 *   stay local and the next flush/startup retries: no change is lost to the network.
 */
@Injectable()
export class WriteScheduler {
  private readonly commitAndSync = inject(CommitAndSync);
  private readonly sync = inject(Sync);
  private readonly refresh = inject(RefreshPort);

  /** Action messages since the last commit; they become the commit message's lines. */
  private pendingMessages: string[] = [];
  private commitTimer: ReturnType<typeof setTimeout> | undefined;
  private pushTimer: ReturnType<typeof setTimeout> | undefined;
  /** Deadline (epoch ms) of the pending debounced commit / push, null when none — signals so the /settings debug countdowns update even without a clock tick. */
  readonly commitDueAt = signal<number | null>(null);
  readonly pushDueAt = signal<number | null>(null);

  /** How many write actions are waiting for the debounced commit (the /debug "pending" pseudo-commit). */
  get pendingCount(): number {
    return this.pendingMessages.length;
  }

  /**
   * The pending action messages, in order — exactly the lines of the message the debounced
   * commit will get (the /debug "pending" pseudo-commit shows them).
   */
  get pendingMessageLines(): readonly string[] {
    return this.pendingMessages;
  }

  /** Record a write action: its message joins the next (debounced) commit. */
  record(message: string): void {
    this.pendingMessages.push(message);
    clearTimeout(this.commitTimer);
    this.commitDueAt.set(Date.now() + COMMIT_DEBOUNCE_MS);
    this.commitTimer = setTimeout(() => void this.commitNow(), COMMIT_DEBOUNCE_MS);
    logInfo('git.writeScheduler', 'recorded', { message, pending: this.pendingMessages.length });
  }

  /** The debounced commit: all pending action messages, one line per action; then debounce the push 1 min. */
  private async commitNow(): Promise<void> {
    this.commitDueAt.set(null);
    if (this.pendingMessages.length === 0) return; // a flush may have committed them already
    const message = this.pendingMessages.join('\n');
    this.pendingMessages = [];
    const outcome = await this.commitAndSync.commitOnly(message);
    if (!outcome.ok) {
      logError('git.writeScheduler', 'commit failed', { error: outcome.error });
      return;
    }
    if (outcome.committed) logInfo('git.writeScheduler', 'committed', { message });
    this.schedulePush();
  }

  private schedulePush(): void {
    clearTimeout(this.pushTimer);
    this.pushDueAt.set(Date.now() + PUSH_DEBOUNCE_MS);
    this.pushTimer = setTimeout(() => void this.pushNow(), PUSH_DEBOUNCE_MS);
  }

  /** The debounced push: pull --rebase then push. A failure leaves the commits local (retry at the next flush). */
  private async pushNow(): Promise<void> {
    this.pushDueAt.set(null);
    const outcome = await this.sync.sync();
    logInfo('git.writeScheduler', outcome.ok ? `pushed (${outcome.result})` : `push failed (${outcome.error})`);
    // The pull may have brought third-party changes: refresh every mounted view.
    if (outcome.ok) this.refresh.notify();
  }

  /**
   * The manual Sync button, app hidden/closed/asleep, and startup: if write actions are
   * pending, commit NOW (debounce ignored) with all their messages as the commit message,
   * then push once (pull --rebase + push) — never a default "chore(…): update" commit.
   * With nothing pending, no commit at all: just pull --rebase + push. If the push fails
   * (network), the commits stay local and a later flush/startup pushes them.
   */
  async flush(): Promise<SyncNowOutcome> {
    clearTimeout(this.commitTimer);
    clearTimeout(this.pushTimer);
    this.commitDueAt.set(null);
    this.pushDueAt.set(null);
    if (this.pendingMessages.length > 0) {
      const message = this.pendingMessages.join('\n');
      this.pendingMessages = [];
      const outcome = await this.commitAndSync.run(message);
      // The pull inside may have brought third-party changes: refresh every mounted view.
      if (outcome.ok) this.refresh.notify();
      return outcome;
    }
    const outcome = await this.sync.sync();
    if (!outcome.ok) return { ok: false, error: outcome.error };
    // The pull may have brought third-party changes: refresh every mounted view.
    this.refresh.notify();
    return { ok: true, committed: false, result: outcome.result };
  }
}
