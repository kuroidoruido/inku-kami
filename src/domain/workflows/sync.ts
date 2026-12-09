import { Injectable, inject } from '@angular/core';
import type { ConnectionInfo } from '../connection.ts';
import { asPullError, GitError, type PullRebaseOutcome, type PushOutcome, type SyncOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { type Credentials, GitPort } from '../ports/git.port.ts';

/** The one remote the app talks to. */
const ORIGIN = 'origin';

/**
 * The repo sync: a real `pull --rebase` (fetch, resolveRef local/remote, merge base,
 * fast-forward, or replay the local-only commits on top of the remote tip via cherry-pick),
 * then push (docs/file-format.md §5). Run at app startup (ui/routes.ts initialRedirect) and
 * by the Sync button (via CommitAndSync). A real conflict (both sides changed the same path
 * since the merge base) is reported as 'conflict' and left for the user.
 */
@Injectable()
export class Sync {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);

  async pullRebase(): Promise<PullRebaseOutcome> {
    const auth = await this.auth();
    if (!auth) return { ok: false, error: 'network' };
    const { info, creds } = auth;
    const branchRef = `refs/heads/${info.branch}`;
    const remoteRef = `refs/remotes/${ORIGIN}/${info.branch}`;
    logInfo('git.pullRebase', 'start', { branch: info.branch, branchRef, remoteRef });
    try {
      await this.git.fetch(info.branch, creds);
      logInfo('git.pullRebase', 'fetch ok');
      const localOid = await this.git.resolveRef(branchRef);
      const remoteOid =
        (await this.git.resolveRefOrNull(remoteRef)) ?? (await this.git.resolveRef('FETCH_HEAD'));
      logInfo('git.pullRebase', 'refs resolved', { localOid, remoteOid });
      if (localOid === remoteOid) return { ok: true, result: 'up-to-date' };

      const bases = await this.git.findMergeBase([localOid, remoteOid]);
      const base = bases[0] as string;
      if (base === localOid) {
        // remote is ahead: fast-forward the branch and the working tree
        await this.git.writeRef(branchRef, remoteOid, { force: true });
        await this.git.checkout(info.branch);
        return { ok: true, result: 'fast-forward' };
      }
      if (base === remoteOid) {
        // local is ahead: nothing to pull, the next push fast-forwards the remote
        return { ok: true, result: 'up-to-date' };
      }

      // diverged: replay the local-only commits on top of the remote tip, oldest first
      const remoteSet = new Set((await this.git.log(remoteOid)).map((c) => c.oid));
      const toReplay = (await this.git.log(localOid))
        .filter((c) => !remoteSet.has(c.oid))
        .map((c) => c.oid)
        .reverse();
      await this.git.writeRef(branchRef, remoteOid, { force: true });
      await this.git.checkout(info.branch);
      logInfo('git.pullRebase', 'replaying commits', { count: toReplay.length, oids: toReplay });
      for (const oid of toReplay) {
        await this.git.cherryPick(oid); // throws GitError('conflict') on conflict
      }
      logInfo('git.pullRebase', 'rebased');
      return { ok: true, result: 'rebased' };
    } catch (err) {
      logError('git.pullRebase', err, { branch: info.branch });
      return { ok: false, error: asPullError(err) };
    }
  }

  async push(): Promise<PushOutcome> {
    const auth = await this.auth();
    if (!auth) return { ok: false, error: 'network' };
    const { info, creds } = auth;
    try {
      await this.git.push(info.branch, creds);
      // Mark the local tip as pushed: the remote-tracking ref is what "unpushed commits"
      // (the /debug view's orange hashes) reads.
      const oid = await this.git.resolveRef(`refs/heads/${info.branch}`);
      // force: the remote-tracking ref already exists after the first push.
      await this.git.writeRef(`refs/remotes/${ORIGIN}/${info.branch}`, oid, { force: true });
      logInfo('git.push', 'ok', { branch: info.branch });
      return { ok: true };
    } catch (err) {
      logError('git.push', err, { branch: info.branch });
      // 401/403: the token reads the repo but may not write to it.
      return { ok: false, error: err instanceof GitError && err.kind === 'auth' ? 'auth' : 'network' };
    }
  }

  /**
   * Sync the repo: pull --rebase, then push (docs/file-format.md §5). The reported result is
   * the pull's; a push failure is reported as 'auth' | 'network'.
   */
  async sync(): Promise<SyncOutcome> {
    const pull = await this.pullRebase();
    if (!pull.ok) return pull;
    const push = await this.push();
    if (!push.ok) return { ok: false, error: push.error };
    return pull;
  }

  /** Connection info + credentials, or null when either is missing. */
  private async auth(): Promise<{ info: ConnectionInfo; creds: Credentials } | null> {
    const info = await this.store.get();
    const token = await this.store.getToken();
    if (!info || !token) return null;
    return { info, creds: { username: info.repoUsername, password: token } };
  }
}
