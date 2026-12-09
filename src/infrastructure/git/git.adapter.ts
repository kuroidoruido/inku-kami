import { Injectable } from '@angular/core';
import git from 'isomorphic-git';
import * as LegacyFS from 'expo-file-system/legacy';
import type {
  Commit,
  Credentials,
  ServerRef,
  StatusRow,
} from '../../domain/ports/git.port.ts';
import { GitPort } from '../../domain/ports/git.port.ts';
import { expoFsClient } from './expo-fs.ts';
import { toGitError } from './git-errors.ts';
import { httpTraced } from './http-traced.ts';
import { GIT_DIR, REPO_DIR, toUri, WORK_DIR } from './paths.ts';

/**
 * GitPort over isomorphic-git on the Expo FileSystem sandbox. The bare repo lives in a
 * fixed directory (`<documents>/inku-kami/repo.git`); the working tree is checked out
 * beside it. This adapter only executes primitives — every workflow (default-branch
 * detection, pull --rebase, commit-and-sync, initUsername) lives in domain/workflows — and
 * translates raw isomorphic-git errors into domain GitErrors (git-errors.ts).
 *
 * Always pass both `dir` and `gitdir` to every isomorphic-git call — omitting `gitdir`
 * silently reads `dir/.git` and was the source of real bugs.
 */

/** The one remote this adapter talks to. */
const ORIGIN = 'origin';

@Injectable()
export class IsomorphicGitAdapter extends GitPort {
  private readonly fs = expoFsClient as never;

  /** Run one git/fs operation, mapping any raw failure onto a domain GitError. */
  private async op<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      throw toGitError(err);
    }
  }

  private onAuth(creds: Credentials): () => { username: string; password: string } {
    return () => ({ username: creds.username, password: creds.password });
  }

  /** Absolute path of a repo-relative worktree path. */
  private workPath(rel: string): string {
    return `${WORK_DIR}/${rel}`;
  }

  override async resetSandbox(): Promise<void> {
    await this.op(async () => {
      await LegacyFS.makeDirectoryAsync(toUri(REPO_DIR), { intermediates: true });
      await LegacyFS.deleteAsync(toUri(GIT_DIR), { idempotent: true });
      await LegacyFS.deleteAsync(toUri(WORK_DIR), { idempotent: true });
      // isomorphic-git stats '.' (the workdir) and the gitdir before cloning: both must exist.
      await LegacyFS.makeDirectoryAsync(toUri(GIT_DIR), { intermediates: true });
      await LegacyFS.makeDirectoryAsync(toUri(WORK_DIR), { intermediates: true });
    });
  }

  override listWorkFiles(): Promise<string[]> {
    return this.op(() => git.listFiles({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR }));
  }

  override async readWorkFile(rel: string): Promise<string | null> {
    try {
      return await LegacyFS.readAsStringAsync(toUri(this.workPath(rel)), {
        encoding: LegacyFS.EncodingType.UTF8,
      });
    } catch {
      return null;
    }
  }

  override writeWorkFile(rel: string, content: string): Promise<void> {
    return this.op(() =>
      LegacyFS.writeAsStringAsync(toUri(this.workPath(rel)), content, {
        encoding: LegacyFS.EncodingType.UTF8,
      }),
    );
  }

  override makeWorkDir(rel: string): Promise<void> {
    return this.op(() => LegacyFS.makeDirectoryAsync(toUri(this.workPath(rel)), { intermediates: true }));
  }

  override listServerRefs(url: string, creds: Credentials): Promise<ServerRef[]> {
    return this.op(() =>
      git.listServerRefs({
        http: httpTraced,
        url,
        onAuth: this.onAuth(creds),
        protocolVersion: 1,
      }),
    );
  }

  override fetch(ref: string, creds: Credentials, opts?: { readonly tags?: boolean }): Promise<void> {
    return this.op(async () => {
      await git.fetch({
        fs: this.fs,
        http: httpTraced,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        remote: ORIGIN,
        ref,
        singleBranch: true,
        ...(opts?.tags === undefined ? {} : { tags: opts.tags }),
        onAuth: this.onAuth(creds),
      });
    });
  }

  override push(ref: string, creds: Credentials): Promise<void> {
    return this.op(async () => {
      await git.push({
        fs: this.fs,
        http: httpTraced,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        remote: ORIGIN,
        ref,
        onAuth: this.onAuth(creds),
      });
    });
  }

  override initRepo(defaultBranch: string): Promise<void> {
    return this.op(() => git.init({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, defaultBranch }));
  }

  override addRemote(url: string): Promise<void> {
    return this.op(() =>
      git.addRemote({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, remote: ORIGIN, url }),
    );
  }

  override listRefs(filepath: string): Promise<string[]> {
    return this.op(() => git.listRefs({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, filepath }));
  }

  override resolveRef(ref: string): Promise<string> {
    return this.op(() => git.resolveRef({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, ref }));
  }

  override async resolveRefOrNull(ref: string): Promise<string | null> {
    try {
      return await this.resolveRef(ref);
    } catch {
      return null;
    }
  }

  override writeRef(
    ref: string,
    value: string,
    opts?: { symbolic?: boolean; force?: boolean },
  ): Promise<void> {
    return this.op(() =>
      git.writeRef({
        fs: this.fs,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        ref,
        value,
        symbolic: opts?.symbolic,
        force: opts?.force,
      }),
    );
  }

  override checkout(ref: string): Promise<void> {
    return this.op(() => git.checkout({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, ref, force: true }));
  }

  override async currentBranch(): Promise<string | null> {
    return (
      (await this.op(() =>
        git.currentBranch({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, fullname: false }),
      )) ?? null
    );
  }

  override findMergeBase(oids: readonly [string, string]): Promise<string[]> {
    return this.op(() => git.findMergeBase({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, oids: [...oids] }));
  }

  override log(ref: string): Promise<Commit[]> {
    return this.op(async () => {
      const entries = await git.log({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, ref });
      return entries.map((c) => ({
        oid: c.oid,
        committedAt: c.commit.committer.timestamp * 1000,
        message: c.commit.message.trim().split('\n')[0],
      }));
    });
  }

  override logPath(ref: string, pathPrefix: string): Promise<Commit[]> {
    return this.op(async () => {
      const entries = await git.log({
        fs: this.fs,
        dir: WORK_DIR,
        gitdir: GIT_DIR,
        ref,
        ...(pathPrefix ? { filepath: pathPrefix.replace(/\/$/, '') } : {}),
      });
      return entries.map((c) => ({
        oid: c.oid,
        committedAt: c.commit.committer.timestamp * 1000,
        message: c.commit.message.trim().split('\n')[0],
      }));
    });
  }

  override cherryPick(oid: string): Promise<void> {
    return this.op(async () => {
      await git.cherryPick({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, oid });
    });
  }

  override statusMatrix(): Promise<StatusRow[]> {
    return this.op(() => git.statusMatrix({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR }) as Promise<StatusRow[]>);
  }

  override addFile(filepath: string): Promise<void> {
    return this.op(() => git.add({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, filepath }));
  }

  override removeFile(filepath: string): Promise<void> {
    return this.op(() => git.remove({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, filepath }));
  }

  override commit(message: string, author: { name: string; email: string }): Promise<void> {
    return this.op(async () => {
      await git.commit({ fs: this.fs, dir: WORK_DIR, gitdir: GIT_DIR, message, author });
    });
  }
}
