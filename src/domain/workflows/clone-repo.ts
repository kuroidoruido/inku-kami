import { Injectable, inject } from '@angular/core';
import { GitError, type CloneOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { type Credentials, GitPort } from '../ports/git.port.ts';

/** The one remote the app talks to. */
const ORIGIN = 'origin';

export interface CloneRequest {
  readonly remoteUrl: string;
  readonly repoUsername: string;
  readonly token: string;
}

/**
 * Clone (or re-clone) the repo and report the remote's default branch. The clone is the
 * connection check (docs/navigation.md §2.1): the repo is cloned once, fully, single
 * branch, into the fixed sandbox directory, and kept there for later syncs.
 *
 * This use case owns the default-branch detection and the manual clone steps
 * (init → addRemote → fetch → writeRef → checkout); the port only executes git primitives.
 */
@Injectable()
export class CloneRepo {
  private readonly git = inject(GitPort);

  async run(req: CloneRequest): Promise<CloneOutcome> {
    const creds: Credentials = { username: req.repoUsername, password: req.token };
    logInfo('git.clone', 'start', {
      url: req.remoteUrl,
      repoUsername: req.repoUsername,
      hasToken: !!req.token,
    });
    try {
      await this.git.resetSandbox();
      // Detect the remote's default branch, then clone exactly that (isomorphic-git cannot
      // resolve HEAD by itself here → NotFoundError). listServerRefs over protocol v1 is
      // used because it matches the protocol of clone's internal fetch; getRemoteInfo2's
      // default v2 returns no refs against some servers (isomorphic-git 1.45.x).
      const serverRefs = await this.git.listServerRefs(req.remoteUrl, creds);
      const heads = serverRefs
        .filter((r) => r.ref.startsWith('refs/heads/'))
        .map((r) => ({ branch: r.ref.slice('refs/heads/'.length), oid: r.oid }));
      const headOid = serverRefs.find((r) => r.ref === 'HEAD')?.oid;
      // listServerRefs does not carry the symref target: HEAD's branch is the one sharing its oid.
      const headBranch = heads.find((h) => h.oid === headOid)?.branch;
      const defaultBranch =
        headBranch ??
        (heads.some((h) => h.branch === 'main')
          ? 'main'
          : heads.some((h) => h.branch === 'master')
            ? 'master'
            : (heads[0]?.branch ?? 'main'));
      logInfo('git.clone', 'remote info', {
        headOid,
        heads: heads.map((h) => h.branch),
        refCount: serverRefs.length,
        defaultBranch,
      });
      if (heads.length === 0) {
        return {
          ok: false,
          error: 'not-found',
          detail: 'aucune branche reçue du serveur (dépôt vide ?)',
        };
      }
      // Manual clone: init + addRemote + fetch, then wire refs/heads/<branch> and HEAD
      // ourselves. git.clone's internal checkout resolves refs/remotes/origin/<branch>,
      // which the fetch did not write under Expo Go; explicit steps keep every stage in
      // the logs. Full depth: shallow complicates push (docs/archi.md §3).
      await this.git.initRepo(defaultBranch);
      await this.git.addRemote(req.remoteUrl);
      await this.git.fetch(defaultBranch, creds, { tags: false });
      logInfo('git.clone', 'refs after fetch', { refs: await this.git.listRefs('refs') });
      const remoteOid = await this.git.resolveRef(`refs/remotes/${ORIGIN}/${defaultBranch}`);
      await this.git.writeRef(`refs/heads/${defaultBranch}`, remoteOid, { force: true });
      await this.git.writeRef('HEAD', `ref: refs/heads/${defaultBranch}`, { symbolic: true, force: true });
      await this.git.checkout(defaultBranch);
      const branch = (await this.git.currentBranch()) ?? defaultBranch;
      logInfo('git.clone', 'ok', { branch });
      return { ok: true, branch };
    } catch (err) {
      logError('git.clone', err, { url: req.remoteUrl });
      if (err instanceof GitError) {
        // 'conflict' cannot occur during a clone; keep the outcome type exact.
        const error = err.kind === 'conflict' ? 'internal' : err.kind;
        return { ok: false, error, detail: err.kind === 'internal' ? err.message : undefined };
      }
      return { ok: false, error: 'internal', detail: (err as Error)?.message };
    }
  }

  /** Does `rootPath` exist in the cloned tree? '' (repo root) always exists. */
  async rootPathExists(rootPath: string): Promise<boolean> {
    if (!rootPath) return true;
    try {
      const files = await this.git.listWorkFiles();
      return files.some((f) => f === rootPath || f.startsWith(`${rootPath}/`));
    } catch {
      return false;
    }
  }
}
