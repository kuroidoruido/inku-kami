import { Injectable } from '@angular/core';
import git from 'isomorphic-git';
import http from 'isomorphic-git/http/web';
import * as LegacyFS from 'expo-file-system/legacy';
import { ConnectionService } from './connection.service.ts';
import {
  CloneOutcome,
  CloneRequest,
  GitService,
  InitOutcome,
  PullRebaseOutcome,
} from './git.service.ts';
import { logError, logInfo } from './logger.ts';

/**
 * isomorphic-git over the Expo FileSystem sandbox. The bare repo lives in a fixed directory
 * (`<documents>/inku-kami/repo.git`); the working tree is checked out beside it.
 */

// Plain, fully decoded native paths, not file:// URIs: isomorphic-git joins dir/gitdir with
// path.join, and a scheme or a leftover %40 would corrupt the joined path. expo-file-system/legacy
// accepts plain absolute paths. Expo Go's documentDirectory can be double-encoded (%2540), so
// decode until stable.
function decodeUriPath(uri: string): string {
  let p = uri.replace(/^file:\/\//, '');
  for (let prev = ''; prev !== p; ) {
    prev = p;
    try {
      p = decodeURIComponent(p);
    } catch {
      break;
    }
  }
  return p;
}
const DOCUMENT_URI = LegacyFS.documentDirectory ?? ''; // as Expo provides it, properly encoded
const DOCUMENT_PATH = decodeUriPath(DOCUMENT_URI);
const REPO_DIR = `${DOCUMENT_PATH}inku-kami`;
const GIT_DIR = `${REPO_DIR}/repo.git`;
const WORK_DIR = `${REPO_DIR}/work`;

/** Map an expo-file-system failure to a Node-style error isomorphic-git understands. */
function toFsError(err: unknown, path: string): Error {
  const e = err as { code?: string; message?: string };
  const message = e?.message ?? '';
  if (e?.code === 'ENOENT' || /FileNotFoundException|ENOENT|No such file/i.test(message)) {
    return Object.assign(new Error(`ENOENT: no such file or directory, '${path}'`), { code: 'ENOENT' });
  }
  return e as Error;
}

/** Parent directory of a path, without importing 'path' here. */
function parentDir(p: string): string {
  const i = p.lastIndexOf('/');
  return i > 0 ? p.slice(0, i) : '/';
}

/**
 * isomorphic-git sometimes passes workdir-relative paths (e.g. `lstat('.')`): resolve them
 * against WORK_DIR. Absolute paths and file:// URIs pass through.
 */
function resolvePath(p: string): string {
  if (p.startsWith('/')) return p.replace(/\/+$/, '').replace(/\/\.$/, '') || '/';
  return `${WORK_DIR}/${p}`.replace(/\/+/g, '/').replace(/\/\.$/, '');
}

// expo-file-system/legacy checks permissions against file:// URI scopes, and Expo Go keeps its
// allowed scope fully percent-encoded (%40anonymous%2F… as one segment): a decoded or
// partially-encoded path never matches the prefix. isomorphic-git works with plain decoded
// paths, so the adapter maps them back onto Expo's own encoded documentDirectory URI.
function toUri(p: string): string {
  if (p.startsWith('file://')) return p;
  if (DOCUMENT_PATH && p.startsWith(DOCUMENT_PATH)) {
    return `${DOCUMENT_URI}${p.slice(DOCUMENT_PATH.length)}`;
  }
  return `file://${p.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * Wrap the web http client to log the status and first bytes of every ref advertisement
 * (info/refs), so a silently empty body coming back from RN's fetch shows up in the logs.
 * Advertisements are small, so they are collected whole; other responses stream through.
 */
function tracedHttp() {
  // The web client returns either a ReadableStream-backed async iterator or a plain array.
  const asAsyncIterator = (body: unknown): AsyncIterator<Uint8Array> => {
    const b = body as AsyncIterable<Uint8Array> & Iterable<Uint8Array>;
    if (b[Symbol.asyncIterator]) return b[Symbol.asyncIterator]();
    const sync = b[Symbol.iterator]();
    return {
      next: async () => sync.next(),
      return: async () => {
        sync.return?.();
        return { value: undefined, done: true };
      },
    };
  };
  return {
    request: async (req: Parameters<typeof http.request>[0]) => {
      const res = await http.request(req);
      const isInfoRefs = /info\/refs/.test(req.url);
      const isPackPost = /git-upload-pack$/.test(req.url) && (req.method ?? 'GET') === 'POST';
      if ((!isInfoRefs && !isPackPost) || !res.body) return res;
      let count = 0;
      let head = '';
      const iter = asAsyncIterator(res.body);
      const tee: AsyncIterable<Uint8Array> = {
        [Symbol.asyncIterator]() {
          return {
            next: async () => {
              const { value, done } = await iter.next();
              if (value) {
                count += value.byteLength;
                if (head.length < 120) {
                  head += Buffer.from(value).toString('latin1').slice(0, 120 - head.length);
                }
              }
              if (done) {
                logInfo('git.http', isInfoRefs ? 'info/refs' : 'upload-pack POST', {
                  url: req.url,
                  status: res.statusCode,
                  bytes: count,
                  head,
                });
              }
              return { value, done };
            },
            return: async () => {
              await iter.return?.();
              return { value: undefined, done: true };
            },
          };
        },
      };
      return { ...res, body: tee as unknown as typeof res.body };
    },
  };
}

const httpTraced = tracedHttp();

/** Minimal promises-style fs adapter over expo-file-system/legacy, as isomorphic-git wants. */
function expoFs() {
  const enc = LegacyFS.EncodingType.UTF8;
  const toB64 = (data: string | Uint8Array) =>
    typeof data === 'string' ? data : Buffer.from(data).toString('base64');
  const argTypeError = () =>
    Object.assign(new TypeError('The "path" argument must be of type string'), {
      code: 'ERR_INVALID_ARG_TYPE',
    });
  const rawPromises: Record<string, (...args: any[]) => Promise<unknown>> = {
      readFile: async (rawPath: string, options?: { encoding?: string }) => {
        // isomorphic-git probes the fs with readFile() and no argument: reject cleanly.
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        try {
          if (options?.encoding === 'utf8') {
            return await LegacyFS.readAsStringAsync(toUri(path), { encoding: enc });
          }
          const b64 = await LegacyFS.readAsStringAsync(toUri(path), {
            encoding: LegacyFS.EncodingType.Base64,
          });
          return Buffer.from(b64, 'base64');
        } catch (err) {
          throw toFsError(err, path);
        }
      },
      writeFile: async (rawPath: string, data: string | Uint8Array) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        await LegacyFS.makeDirectoryAsync(toUri(parentDir(path)), { intermediates: true }).catch(() => undefined);
        if (typeof data === 'string') {
          await LegacyFS.writeAsStringAsync(toUri(path), data, { encoding: enc });
        } else {
          await LegacyFS.writeAsStringAsync(toUri(path), Buffer.from(data).toString('base64'), {
            encoding: LegacyFS.EncodingType.Base64,
          });
        }
      },
      mkdir: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        await LegacyFS.makeDirectoryAsync(toUri(resolvePath(rawPath)), { intermediates: true });
      },
      readdir: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        try {
          return await LegacyFS.readDirectoryAsync(toUri(path));
        } catch (err) {
          throw toFsError(err, path);
        }
      },
      rmdir: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        await LegacyFS.deleteAsync(toUri(resolvePath(rawPath)), { idempotent: true });
      },
      unlink: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        await LegacyFS.deleteAsync(toUri(resolvePath(rawPath)), { idempotent: true });
      },
      rename: async (rawSrc: string, rawDst: string) => {
        if (typeof rawSrc !== 'string' || typeof rawDst !== 'string') throw argTypeError();
        const src = resolvePath(rawSrc);
        const dst = resolvePath(rawDst);
        await LegacyFS.makeDirectoryAsync(toUri(parentDir(dst)), { intermediates: true }).catch(() => undefined);
        try {
          await LegacyFS.moveAsync({ from: toUri(src), to: toUri(dst) });
        } catch (err) {
          throw toFsError(err, src);
        }
      },
      stat: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        const info = await LegacyFS.getInfoAsync(toUri(path));
        if (!info.exists) throw Object.assign(new Error(`ENOENT: stat '${path}'`), { code: 'ENOENT' });
        // Node-style Stats: isomorphic-git's normalizeStats reads mtimeMs/atimeMs/… as numbers.
        const mtimeMs = (info.modificationTime ?? 0) * 1000;
        return {
          isFile: () => !info.isDirectory,
          isDirectory: () => !!info.isDirectory,
          isSymbolicLink: () => false,
          size: info.size ?? 0,
          mode: info.isDirectory ? 0o40755 : 0o100644,
          mtime: new Date(mtimeMs),
          mtimeMs,
          atimeMs: mtimeMs,
          ctimeMs: mtimeMs,
          birthtimeMs: mtimeMs,
        };
      },
      lstat: async (rawPath: string) => {
        if (typeof rawPath !== 'string') throw argTypeError();
        const path = resolvePath(rawPath);
        const info = await LegacyFS.getInfoAsync(toUri(path));
        if (!info.exists) throw Object.assign(new Error(`ENOENT: lstat '${path}'`), { code: 'ENOENT' });
        const mtimeMs = (info.modificationTime ?? 0) * 1000;
        return {
          isFile: () => !info.isDirectory,
          isDirectory: () => !!info.isDirectory,
          isSymbolicLink: () => false,
          size: info.size ?? 0,
          mode: info.isDirectory ? 0o40755 : 0o100644,
          mtime: new Date(mtimeMs),
          mtimeMs,
          atimeMs: mtimeMs,
          ctimeMs: mtimeMs,
          birthtimeMs: mtimeMs,
        };
      },
      readlink: async () => {
        throw new Error('symlinks not supported');
      },
      symlink: async () => {
        throw new Error('symlinks not supported');
      },
  };
  // Log every fs failure with its operation and path: the first sign of a broken adapter.
  const logged: Record<string, (...args: any[]) => Promise<unknown>> = {};
  for (const [op, fn] of Object.entries(rawPromises)) {
    logged[op] = async (...args: any[]) => {
      try {
        return await fn(...args);
      } catch (err) {
        // ENOENT and arg-type probes are normal (existence checks, fs capability probe).
        const code = (err as { code?: string })?.code;
        if (code !== 'ENOENT' && code !== 'ERR_INVALID_ARG_TYPE') {
          logError('git.fs', err, { op, path: typeof args[0] === 'string' ? args[0] : String(args[0]) });
        }
        throw err;
      }
    };
  }
  return { promises: logged };
}

/** Map an isomorphic-git failure to a user-facing error kind. HTTP status lives in data.statusCode. */
function cloneError(err: unknown): 'auth' | 'not-found' | 'network' | 'internal' {
  const e = err as { code?: unknown; data?: { statusCode?: number } };
  const status = e?.data?.statusCode ?? e?.code;
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'not-found';
  if (typeof status === 'number') return 'network'; // other HTTP errors carry a status
  // No HTTP status: fetch-level failure (DNS, TLS, blocked) or an internal/adapter error.
  const message = (err as Error)?.message ?? '';
  if (/network request failed|failed to fetch|networkerror|ECONN|ENOTFOUND|EAI_AGAIN/i.test(message)) {
    return 'network';
  }
  return 'internal';
}

@Injectable()
export class IsomorphicGitService extends GitService {
  constructor(private readonly connection: ConnectionService) {
    super();
  }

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
      const fs2 = expoFs() as never;
      const onAuth = () => ({ username: req.repoUsername, password: req.token });
      await git.init({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, defaultBranch: defaultBranch });
      await git.addRemote({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, remote: 'origin', url: req.remoteUrl });
      await git.fetch({
        fs: fs2,
        http: httpTraced,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        remote: 'origin',
        ref: defaultBranch,
        singleBranch: true,
        tags: false,
        onAuth,
      });
      logInfo('git.clone', 'refs after fetch', {
        refs: await git.listRefs({ fs: fs2, dir: WORK_DIR, gitdir: GIT_DIR, filepath: 'refs' }),
      });
      const remoteOid = await git.resolveRef({
        fs: fs2, gitdir: GIT_DIR, ref: `refs/remotes/origin/${defaultBranch}`,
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
    const fs = expoFs() as never;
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
    const path = info.rootPath ? `${WORK_DIR}/${info.rootPath}/config.json` : `${WORK_DIR}/config.json`;
    try {
      const raw = await LegacyFS.readAsStringAsync(toUri(path), { encoding: LegacyFS.EncodingType.UTF8 });
      const username = (JSON.parse(raw) as { username?: unknown }).username;
      return typeof username === 'string' && username ? username : null;
    } catch {
      return null;
    }
  }

  override async pullRebase(): Promise<PullRebaseOutcome> {
    const info = await this.connection.get();
    const token = await this.connection.getToken();
    if (!info || !token) return { ok: false, error: 'network' };
    const fs = expoFs() as never;
    const onAuth = () => ({ username: info.repoUsername, password: token });
    const branchRef = `refs/heads/${info.branch}`;
    const remoteRef = `refs/remotes/origin/${info.branch}`;
    logInfo('git.pullRebase', 'start', { branch: info.branch, branchRef, remoteRef });
    try {
      await git.fetch({
        fs, http: httpTraced, dir: WORK_DIR, gitdir: GIT_DIR,
        remote: 'origin', ref: info.branch, singleBranch: true, onAuth,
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
      const message = (err as Error)?.message ?? '';
      if (/conflict/i.test(message)) return { ok: false, error: 'conflict' };
      const mapped = cloneError(err);
      return { ok: false, error: mapped === 'auth' ? 'auth' : 'network' };
    }
  }

  override async initUsername(username: string): Promise<InitOutcome> {
    const info = await this.connection.get();
    const token = await this.connection.getToken();
    if (!info || !token) return { ok: false, error: 'io' };
    const fs = expoFs() as never;
    try {
      logInfo('git.initUsername', 'writing config', { rootPath: info.rootPath, branch: info.branch });
      const configPath = info.rootPath
        ? `${WORK_DIR}/${info.rootPath}/config.json`
        : `${WORK_DIR}/config.json`;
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
      await git.commit({
        fs,
        dir: WORK_DIR, gitdir: GIT_DIR,
        message: 'chore: init Inku Kami config',
        author: { name: info.repoUsername, email: `${info.repoUsername}@localhost` },
      });
      // The single canonical sync flow: commit → pull --rebase → push (docs/file-format.md §5).
      logInfo('git.initUsername', 'committed, pulling');
      const rebase = await this.pullRebase();
      logInfo('git.initUsername', 'rebase done', { rebase });
      if (!rebase.ok) return { ok: false, error: rebase.error === 'conflict' ? 'conflict' : 'push-failed' };
      const push = () =>
        git.push({
          fs,
          http: httpTraced,
          dir: WORK_DIR,
          gitdir: GIT_DIR,
          remote: 'origin',
          ref: info.branch,
          onAuth: () => ({ username: info.repoUsername, password: token }),
        });
      try {
        await push();
        logInfo('git.initUsername', 'pushed');
      } catch (err) {
        logError('git.initUsername', err, { phase: 'push' });
        // push rejected: pull --rebase and retry once; a real conflict surfaces as such
        const retry = await this.pullRebase();
        if (!retry.ok) return { ok: false, error: retry.error === 'conflict' ? 'conflict' : 'push-failed' };
        await push().catch((e) => {
          logError('git.initUsername', e, { phase: 'push-retry' });
          throw new Error('push failed');
        });
      }
      return { ok: true };
    } catch (err) {
      logError('git.initUsername', err, { phase: 'io' });
      return { ok: false, error: 'push-failed' };
    }
  }
}
