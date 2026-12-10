import { Injectable, inject } from '@angular/core';
import { treeLines } from '../tree.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { WriteScheduler } from './write-scheduler.ts';

/** One commit entry of the debug view's history: 6-char hash, committer date (ms), first message line, pushed flag. */
export interface CommitLine {
  readonly hash: string;
  readonly at: number;
  readonly message: string;
  /** False when the commit is local-only (not on the remote-tracking ref): shown orange in /debug. */
  readonly pushed: boolean;
}

/** The debug view's content: the target directory's label, its `tree`-style lines, and the commits touching it. */
export interface IntrospectResult {
  /** The inspected directory: the connection's rootPath, or "." for the repo root. */
  readonly root: string;
  /** The `tree`-like listing of the directory's files, one line per entry. */
  readonly lines: readonly string[];
  /** The commits that touch the inspected directory, newest first (short hash + message). */
  readonly commits: readonly CommitLine[];
  /** Pending write actions, as the lines of the message the debounced commit will get — the /debug "pending" pseudo-commit. */
  readonly pendingMessages: readonly string[];
  /** The raw `<root>/config.json` source, or null when absent — the /debug "Config" section. */
  readonly config: string | null;
}

/**
 * The "Introspecter" button of the debug section (Settings, debug mode on): the raw
 * `tree`-like listing of the directory the app works in (the connection's rootPath) inside
 * the repo — every worktree file under it, as relative paths rendered by {@link treeLines} —
 * plus the history of that directory (commits touching it, via GitPort.logPath).
 */
@Injectable()
export class Introspect {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);

  async run(): Promise<IntrospectResult> {
    const info = await this.store.get();
    const root = info?.rootPath ?? '';
    const prefix = root ? `${root}/` : '';
    const files = (await this.git.listWorkFiles())
      .filter((f) => f.startsWith(prefix))
      .map((f) => f.slice(prefix.length));
    const commits = await this.git.logPath('HEAD', prefix);
    // Unpushed = not reachable from the remote-tracking ref (written after each successful push).
    const remoteRef = `refs/remotes/origin/${info?.branch ?? 'main'}`;
    const pushedOids = new Set(
      (await this.git.resolveRefOrNull(remoteRef)) === null ? [] : (await this.git.log(remoteRef)).map((c) => c.oid),
    );
    return {
      root: root || '.',
      lines: treeLines(root || '.', files),
      commits: commits.map((c) => ({ hash: c.oid.slice(0, 6), at: c.committedAt, message: c.message, pushed: pushedOids.has(c.oid) })),
      pendingMessages: this.scheduler.pendingMessageLines,
      config: await this.git.readWorkFile(prefix ? `${prefix}config.json` : 'config.json'),
    };
  }
}
