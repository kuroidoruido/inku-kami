import type { GitError } from '../errors.ts';

/**
 * Git port: the primitives the domain workflows orchestrate (fetch, resolveRef, cherryPick,
 * statusMatrix…), not use cases. Paths are repo-relative for worktree files (`readWorkFile`)
 * and full ref names for refs. Every method that can fail throws a {@link GitError} (the
 * adapter maps raw isomorphic-git errors onto its kind); `readWorkFile` and
 * `resolveRefOrNull` are the non-throwing reads, returning null instead.
 */

/** One ref of the remote's advertisement (listServerRefs, protocol v1). */
export interface ServerRef {
  readonly ref: string;
  readonly oid: string;
}

/** One commit of a `log` walk. `committedAt` is the committer date, in ms since the epoch. */
export interface Commit {
  readonly oid: string;
  readonly committedAt: number;
  /** Full commit message — may span several lines (the scheduler commits one line per action). */
  readonly message: string;
}

/** One statusMatrix row: [filepath, HEAD, index, workdir] (0 = absent). */
export type StatusRow = readonly [filepath: string, head: number, index: number, workdir: number];

/** HTTPS basic-auth credentials for the one remote. */
export interface Credentials {
  readonly username: string;
  readonly password: string;
}

export abstract class GitPort {
  /** Recreate the sandbox: wipe `<documents>/inku-kami/repo.git` and `work`, make them empty. */
  abstract resetSandbox(): Promise<void>;

  /** Files of the checked-out worktree, repo-relative. */
  abstract listWorkFiles(): Promise<string[]>;

  /** Raw content of a worktree file (repo-relative path), or null when missing/unreadable. */
  abstract readWorkFile(rel: string): Promise<string | null>;

  /** Overwrite a worktree file (repo-relative path) with UTF-8 content. */
  abstract writeWorkFile(rel: string, content: string): Promise<void>;

  /** Create a directory inside the worktree (repo-relative path), parents included. */
  abstract makeWorkDir(rel: string): Promise<void>;

  /** The remote's ref advertisement (protocol v1: getRemoteInfo2's v2 returns no refs on some servers). */
  abstract listServerRefs(url: string, creds: Credentials): Promise<ServerRef[]>;

  /** Fetch one branch of origin into the local repo. */
  abstract fetch(ref: string, creds: Credentials, opts?: { readonly tags?: boolean }): Promise<void>;

  /** Push one branch (the current one) to origin. */
  abstract push(ref: string, creds: Credentials): Promise<void>;

  /** `git init` the bare repo with the given default branch. */
  abstract initRepo(defaultBranch: string): Promise<void>;

  /** `git addRemote origin <url>`. */
  abstract addRemote(url: string): Promise<void>;

  /** Refs under a filepath prefix, e.g. `refs`. */
  abstract listRefs(filepath: string): Promise<string[]>;

  /** Resolve a ref to its oid; throws GitError when the ref does not exist. */
  abstract resolveRef(ref: string): Promise<string>;

  /** Resolve a ref to its oid, or null when it does not exist. */
  abstract resolveRefOrNull(ref: string): Promise<string | null>;

  /** Write a ref (absolute oid or, with `symbolic`, a `ref: ...` target). */
  abstract writeRef(ref: string, value: string, opts?: { symbolic?: boolean; force?: boolean }): Promise<void>;

  /** Check out a branch into the worktree (force). */
  abstract checkout(ref: string): Promise<void>;

  /** The checked-out branch's short name, or null when detached. */
  abstract currentBranch(): Promise<string | null>;

  /** Merge bases of two oids. */
  abstract findMergeBase(oids: readonly [string, string]): Promise<string[]>;

  /** Commit walk from a ref, newest first. */
  abstract log(ref: string): Promise<Commit[]>;

  /**
   * Commit walk from a ref, newest first, restricted to the commits that touch `pathPrefix`
   * (a directory prefix like `books/`; empty = every commit). The /debug view's history.
   */
  abstract logPath(ref: string, pathPrefix: string): Promise<Commit[]>;

  /** Cherry-pick one commit onto HEAD; throws GitError('conflict') on a real conflict. */
  abstract cherryPick(oid: string): Promise<void>;

  /** statusMatrix of the whole worktree. */
  abstract statusMatrix(): Promise<StatusRow[]>;

  /** Stage one worktree file (repo-relative path). */
  abstract addFile(filepath: string): Promise<void>;

  /** Stage the removal of one worktree file (repo-relative path). */
  abstract removeFile(filepath: string): Promise<void>;

  /** Commit the index with the given message and author. */
  abstract commit(message: string, author: { name: string; email: string }): Promise<void>;
}
