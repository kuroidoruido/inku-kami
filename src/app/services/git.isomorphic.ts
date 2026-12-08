import { Injectable, inject } from '@angular/core';
import git from 'isomorphic-git';
import * as LegacyFS from 'expo-file-system/legacy';
import { ConnectionInfo, ConnectionService } from './connection.service.ts';
import {
  CloneOutcome,
  CloneRequest,
  GitService,
  InitOutcome,
  PullRebaseOutcome,
  PushOutcome,
  SyncNowOutcome,
} from './git.service.ts';
import { defaultCommitMessage } from './git/commit-message.ts';
import { cloneError, pullError, pushError } from './git/errors.ts';
import { expoFsClient } from './git/expo-fs.ts';
import { httpTraced } from './git/http-traced.ts';
import { GIT_DIR, REPO_DIR, toUri, WORK_DIR } from './git/paths.ts';
import { logError, logInfo } from './logger.ts';

/**
 * isomorphic-git over the Expo FileSystem sandbox. The bare repo lives in a fixed directory
 * (`<documents>/inku-kami/repo.git`); the working tree is checked out beside it.
 */

/** The one remote this service talks to. */
const ORIGIN = 'origin';

@Injectable()
export class IsomorphicGitService extends GitService {
  private readonly connection = inject(ConnectionService);

  override async clone(req: CloneRequest): Promise<CloneOutcome> {
    logInfo('git.clone', 'start', {
      url: req.remoteUrl,
      repoUsername: req.repoUsername,
      hasToken: !!req.token,
      gitdir: GIT_DIR,
      dir: WORK_DIR,
    });
    try {
      await LegacyFS.makeDirectoryAsync(toUri(REPO_DIR), { intermediates: true });
      await LegacyFS.deleteAsync(toUri(GIT_DIR), { idempotent: true });
      await LegacyFS.deleteAsync(toUri(WORK_DIR), { idempotent: true });
      // isomorphic-git stats '.' (the workdir) and the gitdir before cloning: both must exist.
      await LegacyFS.makeDirectoryAsync(toUri(GIT_DIR), { intermediates: true });
      await LegacyFS.makeDirectoryAsync(toUri(WORK_DIR), { intermediates: true });
      // Detect the remote's default branch, then clone exactly that (isomorphic-git cannot
      // resolve HEAD by itself here → NotFoundError). listServerRefs over protocol v1 is
      // used because it matches the protocol of clone's internal fetch; getRemoteInfo2's
      // default v2 returns no refs against this server (isomorphic-git 1.45.x).
      const serverRefs = await git.listServerRefs({
        http: httpTraced,
        url: req.remoteUrl,
        onAuth: () => ({ username: req.repoUsername, password: req.token }),
        protocolVersion: 1,
      });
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
      const fs2 = expoFsClient as never;
      const onAuth = () => ({ username: req.repoUsername, password: req.token });
      await git.init({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, defaultBranch: defaultBranch });
      await git.addRemote({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, remote: ORIGIN, url: req.remoteUrl });
      await git.fetch({
        fs: fs2,
        http: httpTraced,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        remote: ORIGIN,
        ref: defaultBranch,
        singleBranch: true,
        tags: false,
        onAuth,
      });
      logInfo('git.clone', 'refs after fetch', {
        refs: await git.listRefs({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, filepath: 'refs' }),
      });
      const remoteOid = await git.resolveRef({
        fs: fs2, gitdir: GIT_DIR, ref: `refs/remotes/${ORIGIN}/${defaultBranch}`,
      });
      await git.writeRef({ fs: fs2, gitdir: GIT_DIR, ref: `refs/heads/${defaultBranch}`, value: remoteOid, force: true });
      await git.writeRef({ fs: fs2, gitdir: GIT_DIR, ref: 'HEAD', value: `ref: refs/heads/${defaultBranch}`, symbolic: true, force: true });
      await git.checkout({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, ref: defaultBranch, force: true });
      const branch = (await git.currentBranch({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, fullname: false })) ?? defaultBranch;
      logInfo('git.clone', 'ok', { branch });
      return { ok: true, branch };
    } catch (err) {
      logError('git.clone', err, { url: req.remoteUrl });
      const error = cloneError(err);
      return { ok: false, error, detail: error === 'internal' ? (err as Error)?.message : undefined };
    }
  }

  override async rootPathExists(rootPath: string): Promise<boolean> {
    if (!rootPath) return true;
    const fs = expoFsClient as never;
    try {
      const files = await git.listFiles({ fs, dir: WORK_DIR, gitdir: GIT_DIR });
      return files.some((f) => f === rootPath || f.startsWith(`${rootPath}/`));
    } catch {
      return false;
    }
  }

  override async readUsername(): Promise<string | null> {
    const info = await this.connection.get();
    if (!info) return null;
    const username = (await this.readConfig(info.rootPath))['username'];
    return typeof username === 'string' && username ? username : null;
  }

  override async readPal(year: number): Promise<string | null> {
    const info = await this.connection.get();
    if (!info) return null;
    const path = info.rootPath ? `${WORK_DIR}/${info.rootPath}/${year}.md` : `${WORK_DIR}/${year}.md`;
    try {
      return await LegacyFS.readAsStringAsync(toUri(path), { encoding: LegacyFS.EncodingType.UTF8 });
    } catch {
      return null;
    }
  }

  override async readImplicitTags(): Promise<Record<string, string>> {
    const info = await this.connection.get();
    if (!info) return {};
    const tags = (await this.readConfig(info.rootPath))['implicitTags'];
    if (!tags || typeof tags !== 'object') return {};
    return Object.fromEntries(
      Object.entries(tags as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  }

  override async pullRebase(): Promise<PullRebaseOutcome> {
    const auth = await this.auth();
    if (!auth) return { ok: false, error: 'network' };
    const { info, onAuth } = auth;
    const fs = expoFsClient as never;
    const branchRef = `refs/heads/${info.branch}`;
    const remoteRef = `refs/remotes/${ORIGIN}/${info.branch}`;
    logInfo('git.pullRebase', 'start', { branch: info.branch, branchRef, remoteRef });
    try {
      await git.fetch({
        fs, http: httpTraced, dir: WORK_DIR, gitdir: GIT_DIR,
        remote: ORIGIN, ref: info.branch, singleBranch: true, onAuth,
      });
      logInfo('git.pullRebase', 'fetch ok');
      const localOid = await git.resolveRef({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: branchRef });
      const remoteOid =
        (await git.resolveRef({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: remoteRef }).catch(() => null)) ??
        (await git.resolveRef({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: 'FETCH_HEAD' }));
      logInfo('git.pullRebase', 'refs resolved', { localOid, remoteOid });
      if (localOid === remoteOid) return { ok: true, result: 'up-to-date' };

      const bases = await git.findMergeBase({ fs, dir: WORK_DIR, gitdir: GIT_DIR, oids: [localOid, remoteOid] });
      const base = bases[0] as string;
      if (base === localOid) {
        // remote is ahead: fast-forward the branch and the working tree
        await git.writeRef({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: branchRef, value: remoteOid, force: true });
        await git.checkout({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: info.branch, force: true });
        return { ok: true, result: 'fast-forward' };
      }
      if (base === remoteOid) {
        // local is ahead: nothing to pull, the next push fast-forwards the remote
        return { ok: true, result: 'up-to-date' };
      }

      // diverged: replay the local-only commits on top of the remote tip, oldest first
      const remoteSet = new Set((await git.log({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: remoteOid })).map((c) => c.oid));
      const toReplay = (await git.log({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: localOid }))
        .filter((c) => !remoteSet.has(c.oid))
        .map((c) => c.oid)
        .reverse();
      await git.writeRef({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: branchRef, value: remoteOid, force: true });
      await git.checkout({ fs, dir: WORK_DIR, gitdir: GIT_DIR, ref: info.branch, force: true });
      logInfo('git.pullRebase', 'replaying commits', { count: toReplay.length, oids: toReplay });
      for (const oid of toReplay) {
        await git.cherryPick({ fs, dir: WORK_DIR, gitdir: GIT_DIR, oid }); // throws on conflict
      }
      logInfo('git.pullRebase', 'rebased');
      return { ok: true, result: 'rebased' };
    } catch (err) {
      logError('git.pullRebase', err, { branch: info.branch });
      return { ok: false, error: pullError(err) };
    }
  }

  override async push(): Promise<PushOutcome> {
    const auth = await this.auth();
    if (!auth) return { ok: false, error: 'network' };
    const { info, onAuth } = auth;
    try {
      await git.push({
        fs: expoFsClient as never,
        http: httpTraced,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        remote: ORIGIN,
        ref: info.branch,
        onAuth,
      });
      logInfo('git.push', 'ok', { branch: info.branch });
      return { ok: true };
    } catch (err) {
      logError('git.push', err, { branch: info.branch });
      // 403/401: the token reads the repo but may not write to it.
      return { ok: false, error: pushError(err) === 'auth' ? 'auth' : 'network' };
    }
  }

  override async commitAndSync(): Promise<SyncNowOutcome> {
    const auth = await this.auth();
    if (!auth) return { ok: false, error: 'io' };
    const { info } = auth;
    const fs = expoFsClient as never;
    try {
      // Stage every change under the Inku Kami root (the app never touches the rest of the repo).
      const underRoot = (f: string) => !info.rootPath || f === info.rootPath || f.startsWith(`${info.rootPath}/`);
      const matrix = (await git.statusMatrix({ fs, dir: WORK_DIR, gitdir: GIT_DIR })).filter((row) => underRoot(row[0]));
      const staged = matrix.filter((row) => row[2] !== row[3]); // index differs from workdir
      let committed = false;
      if (staged.length > 0) {
        for (const row of staged) {
          if (row[3] === 0) await git.remove({ fs, dir: WORK_DIR, gitdir: GIT_DIR, filepath: row[0] });
          else await git.add({ fs, dir: WORK_DIR, gitdir: GIT_DIR, filepath: row[0] });
        }
        await this.commit(defaultCommitMessage(info.rootPath), info);
        committed = true;
        logInfo('git.commitAndSync', 'committed', { files: staged.length, message: defaultCommitMessage(info.rootPath) });
      }
      const sync = await this.sync();
      if (!sync.ok) return { ok: false, error: sync.error };
      return { ok: true, committed, result: sync.result };
    } catch (err) {
      logError('git.commitAndSync', err, { rootPath: info.rootPath });
      const mapped = pullError(err);
      return { ok: false, error: mapped };
    }
  }

  override async initUsername(username: string): Promise<InitOutcome> {
    const auth = await this.auth();
    if (!auth) return { ok: false, error: 'io' };
    const { info } = auth;
    const fs = expoFsClient as never;
    try {
      logInfo('git.initUsername', 'writing config', { rootPath: info.rootPath, branch: info.branch });
      const configPath = this.workPath('config.json', info.rootPath);
      let config: Record<string, unknown> = {};
      try {
        config = JSON.parse(
          await LegacyFS.readAsStringAsync(toUri(configPath), { encoding: LegacyFS.EncodingType.UTF8 }),
        ) as Record<string, unknown>;
      } catch {
        // no config.json yet: start from scratch
      }
      config['username'] = username;
      config['auth'] = { tokenKey: info.tokenKey };
      if (info.rootPath) await LegacyFS.makeDirectoryAsync(toUri(`${WORK_DIR}/${info.rootPath}`), { intermediates: true });
      await LegacyFS.writeAsStringAsync(
        toUri(configPath),
        JSON.stringify(config, null, 2),
        { encoding: LegacyFS.EncodingType.UTF8 },
      );

      await git.add({ fs, dir: WORK_DIR, gitdir: GIT_DIR, filepath: info.rootPath ? `${info.rootPath}/config.json` : 'config.json' });
      await this.commit(defaultCommitMessage(info.rootPath), info);
      // The single canonical sync flow: commit → pull --rebase → push (docs/file-format.md §5).
      logInfo('git.initUsername', 'committed, pulling');
      const rebase = await this.pullRebase();
      logInfo('git.initUsername', 'rebase done', { rebase });
      if (!rebase.ok) return { ok: false, error: rebase.error === 'conflict' ? 'conflict' : 'push-failed' };
      const first = await this.push();
      if (first.ok) {
        logInfo('git.initUsername', 'pushed');
        return { ok: true };
      }
      // push rejected: pull --rebase and retry once; a real conflict surfaces as such
      const retry = await this.pullRebase();
      if (!retry.ok) return { ok: false, error: retry.error === 'conflict' ? 'conflict' : 'push-failed' };
      const second = await this.push();
      if (!second.ok) return { ok: false, error: second.error === 'auth' ? 'auth' : 'push-failed' };
      return { ok: true };
    } catch (err) {
      logError('git.initUsername', err, { phase: 'io' });
      return { ok: false, error: 'push-failed' };
    }
  }

  /** Connection info + token + onAuth, or null when either is missing. */
  private async auth(): Promise<{
    info: ConnectionInfo;
    token: string;
    onAuth: () => { username: string; password: string };
  } | null> {
    const info = await this.connection.get();
    const token = await this.connection.getToken();
    if (!info || !token) return null;
    return { info, token, onAuth: () => ({ username: info.repoUsername, password: token }) };
  }

  /** Absolute path of `rel` inside the worktree, under the Inku Kami root when set. */
  private workPath(rel: string, rootPath: string): string {
    return rootPath ? `${WORK_DIR}/${rootPath}/${rel}` : `${WORK_DIR}/${rel}`;
  }

  /** Parsed `<root>/config.json`, or {} when it is missing or unreadable. */
  private async readConfig(rootPath: string): Promise<Record<string, unknown>> {
    try {
      const raw = await LegacyFS.readAsStringAsync(toUri(this.workPath('config.json', rootPath)), {
        encoding: LegacyFS.EncodingType.UTF8,
      });
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }

  /** Commit with the repo username as author. */
  private async commit(message: string, info: ConnectionInfo): Promise<void> {
    await git.commit({
      fs: expoFsClient as never,
      dir: WORK_DIR,
      gitdir: GIT_DIR,
      message,
      author: { name: info.repoUsername, email: `${info.repoUsername}@localhost` },
    });
  }
}
