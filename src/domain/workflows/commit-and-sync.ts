import { Injectable, inject } from '@angular/core';
import { defaultCommitMessage } from '../commit-message.ts';
import { asPullError, type SyncNowOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { Sync } from './sync.ts';

/**
 * The Sync button (ui/settings): stage every change under the Inku Kami root (the app never
 * touches the rest of the repo), commit it with the default message (`defaultCommitMessage`),
 * then pull --rebase and push via {@link Sync}. Nothing to commit is not an error:
 * `committed` is false and the pull/push still runs.
 */
@Injectable()
export class CommitAndSync {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly sync = inject(Sync);

  /**
   * `message` names the commit when the caller is a book action (add/move/reorder,
   * commit-message.ts); omitted, the default `chore(<rootPath>): update` is used.
   */
  async run(message?: string): Promise<SyncNowOutcome> {
    const info = await this.store.get();
    const token = await this.store.getToken();
    if (!info || !token) return { ok: false, error: 'io' };
    const commitMessage = message ?? defaultCommitMessage(info.rootPath);
    try {
      const underRoot = (f: string) => !info.rootPath || f === info.rootPath || f.startsWith(`${info.rootPath}/`);
      const matrix = (await this.git.statusMatrix()).filter((row) => underRoot(row[0]));
      const staged = matrix.filter((row) => row[2] !== row[3]); // index differs from workdir
      let committed = false;
      if (staged.length > 0) {
        for (const row of staged) {
          if (row[3] === 0) await this.git.removeFile(row[0]);
          else await this.git.addFile(row[0]);
        }
        await this.git.commit(commitMessage, {
          name: info.repoUsername,
          email: `${info.repoUsername}@localhost`,
        });
        committed = true;
        logInfo('git.commitAndSync', 'committed', {
          files: staged.length,
          message: commitMessage,
        });
      }
      const outcome = await this.sync.sync();
      if (!outcome.ok) return { ok: false, error: outcome.error };
      return { ok: true, committed, result: outcome.result };
    } catch (err) {
      logError('git.commitAndSync', err, { rootPath: info.rootPath });
      return { ok: false, error: asPullError(err) };
    }
  }
}
