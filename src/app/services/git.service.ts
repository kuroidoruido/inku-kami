/**
 * Git operations for onboarding and later syncs. Abstract so components stay loadable in
 * Node tests; the concrete isomorphic-git implementation is only registered in `main.ts`.
 *
 * The clone is the connection check (docs/navigation.md §2.1): the repo is cloned once,
 * fully, single branch, into a fixed sandbox directory, and kept there for later syncs.
 */

export type CloneOutcome =
  | { readonly ok: true; readonly branch: string }
  | CloneFailure;

export type CloneError = 'auth' | 'not-found' | 'network' | 'invalid-url' | 'internal';

/** Clone failure with the underlying message attached, so the UI can show it. */
export type CloneFailure = { readonly ok: false; readonly error: CloneError; readonly detail?: string };

export type PullRebaseOutcome =
  | { readonly ok: true; readonly result: 'up-to-date' | 'fast-forward' | 'rebased' }
  | { readonly ok: false; readonly error: 'conflict' | 'auth' | 'network' };

export type InitOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: 'push-failed' | 'auth' | 'conflict' | 'io' };

export interface CloneRequest {
  readonly remoteUrl: string;
  readonly repoUsername: string;
  readonly token: string;
}

export abstract class GitService {
  /** Clone (or re-clone) the repo and report the remote's default branch. */
  abstract clone(req: CloneRequest): Promise<CloneOutcome>;

  /** Does `rootPath` exist in the cloned tree? '' (repo root) always exists. */
  abstract rootPathExists(rootPath: string): Promise<boolean>;

  /** `username` from `<root>/config.json` in the cloned repo, or null when absent/empty. */
  abstract readUsername(): Promise<string | null>;

  /**
   * A real `pull --rebase`: fetch, then replay the local commits on top of the remote tip
   * (cherry-pick). Fast-forwards when the local branch is behind, no-op when up to date.
   * A real conflict (both sides changed the same path since the merge base) is reported as
   * 'conflict' and left for the user, per docs/file-format.md §5.
   */
  abstract pullRebase(): Promise<PullRebaseOutcome>;

  /**
   * New Inku Kami: write/merge `<root>/config.json` with `username` and the token-key
   * reference, then commit → pull --rebase → push (the single canonical sync flow,
   * docs/file-format.md §5). Retries the push once after a pull --rebase when rejected.
   */
  abstract initUsername(username: string): Promise<InitOutcome>;
}
