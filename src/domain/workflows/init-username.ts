import { Injectable, inject } from '@angular/core';
import { updateUsernameCommitMessage } from '../commit-message.ts';
import type { InitOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { Sync } from './sync.ts';

/**
 * New Inku Kami (or a renamed user): write/merge `<root>/config.json` with `username` and
 * the token-key reference, then commit → pull --rebase → push (the single canonical sync
 * flow, docs/file-format.md §5), retrying the push once after a pull --rebase when rejected.
 * The config.json read/merge/write itself lives here, not in the adapter: the port only
 * reads and writes worktree files.
 */
@Injectable()
export class InitUsername {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly sync = inject(Sync);
  private readonly refresh = inject(RefreshPort);

  /** `username` from `<root>/config.json` in the cloned repo, or null when absent/empty. */
  async readUsername(): Promise<string | null> {
    const info = await this.store.get();
    if (!info) return null;
    const username = (await this.readConfig(info.rootPath)).username;
    return typeof username === 'string' && username ? username : null;
  }

  async run(username: string): Promise<InitOutcome> {
    const info = await this.store.get();
    const token = await this.store.getToken();
    if (!info || !token) return { ok: false, error: 'io' };
    try {
      logInfo('git.initUsername', 'writing config', { rootPath: info.rootPath, branch: info.branch });
      const configRel = info.rootPath ? `${info.rootPath}/config.json` : 'config.json';
      const config = await this.readConfig(info.rootPath);
      config.username = username;
      config.auth = { tokenKey: info.tokenKey };
      if (info.rootPath) await this.git.makeWorkDir(info.rootPath);
      await this.git.writeWorkFile(configRel, JSON.stringify(config, null, 2));

      await this.git.addFile(configRel);
      await this.git.commit(updateUsernameCommitMessage(info.rootPath), {
        name: info.repoUsername,
        email: `${info.repoUsername}@localhost`,
      });
      // The single canonical sync flow: commit → pull --rebase → push (docs/file-format.md §5).
      logInfo('git.initUsername', 'committed, pulling');
      const rebase = await this.sync.pullRebase();
      logInfo('git.initUsername', 'rebase done', { rebase });
      if (!rebase.ok) return { ok: false, error: rebase.error === 'conflict' ? 'conflict' : 'push-failed' };
      const first = await this.sync.push();
      if (first.ok) {
        logInfo('git.initUsername', 'pushed');
        this.refresh.notify();
        return { ok: true };
      }
      // push rejected: pull --rebase and retry once; a real conflict surfaces as such
      const retry = await this.sync.pullRebase();
      if (!retry.ok) return { ok: false, error: retry.error === 'conflict' ? 'conflict' : 'push-failed' };
      const second = await this.sync.push();
      if (!second.ok) return { ok: false, error: second.error === 'auth' ? 'auth' : 'push-failed' };
      this.refresh.notify();
      return { ok: true };
    } catch (err) {
      logError('git.initUsername', err, { phase: 'io' });
      return { ok: false, error: 'push-failed' };
    }
  }

  /** Parsed `<root>/config.json`, or {} when it is missing or unreadable. */
  private async readConfig(rootPath: string): Promise<Record<string, unknown>> {
    const rel = rootPath ? `${rootPath}/config.json` : 'config.json';
    const raw = await this.git.readWorkFile(rel);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
}
