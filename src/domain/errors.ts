/**
 * Domain error kinds and workflow outcomes. Pure types plus one exception class: the
 * infrastructure adapters map raw transport errors (HTTP statuses, isomorphic-git
 * messages) onto these kinds at the port boundary, so the workflows never see a raw error.
 * The UI maps kinds to French messages (ui/repo-config.ts); the domain only handles kinds.
 */

/** Clone failure kinds. `detail` (when set) is shown by the UI next to the mapped message. */
export type CloneError = 'auth' | 'not-found' | 'network' | 'invalid-url' | 'internal';

export type CloneFailure = { readonly ok: false; readonly error: CloneError; readonly detail?: string };

export type CloneOutcome =
  | { readonly ok: true; readonly branch: string }
  | CloneFailure;

export type RebaseResult = 'up-to-date' | 'fast-forward' | 'rebased';

/** pull --rebase failure kinds: a real conflict, an auth failure, or anything network-ish. */
export type PullError = 'conflict' | 'auth' | 'network';

export type PullRebaseOutcome =
  | { readonly ok: true; readonly result: RebaseResult }
  | { readonly ok: false; readonly error: PullError };

export type PushError = 'auth' | 'network';

export type PushOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: PushError };

/** Sync (pull --rebase then push) reports the pull's result, or a push failure as auth/network. */
export type SyncOutcome = PullRebaseOutcome;

export type SyncNowError = PullError | 'io';

/** The Sync button: stage + commit + sync; `committed: false` when there was nothing to commit. */
export type SyncNowOutcome =
  | { readonly ok: true; readonly committed: boolean; readonly result: RebaseResult }
  | { readonly ok: false; readonly error: SyncNowError };

/** Copying a PAL line to the clipboard: only a read/clipboard failure can make it fail. */
export type CopyItemOutcome = { readonly ok: true } | { readonly ok: false; readonly error: 'io' };

/**
 * A write action (add/move/reorder) whose file edit succeeded: the commit is only SCHEDULED
 * (debounced, write-scheduler.ts), so the outcome is about the local file write, not the
 * network. `ok: false` ('io') means the PAL file could not be read/written.
 */
export type WriteOutcome = { readonly ok: true } | { readonly ok: false; readonly error: 'io' };

/** Stage + commit under the root, no network. `committed: false` when there was nothing to commit. */
export type CommitOutcome =
  | { readonly ok: true; readonly committed: boolean }
  | { readonly ok: false; readonly error: SyncNowError };

export type InitError = 'push-failed' | 'auth' | 'conflict' | 'io';

export type InitOutcome =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: InitError };

/**
 * Kinds a GitPort primitive can fail with. `invalid-url` is a clone-request problem and
 * never comes out of a primitive; `conflict` is reported by cherry-pick.
 */
export type GitErrorKind = 'conflict' | 'auth' | 'not-found' | 'network' | 'internal';

/**
 * The one error type that crosses the port boundary: adapters throw it (raw error as
 * `cause`, raw message preserved), workflows catch it and turn it into an outcome kind.
 */
export class GitError extends Error {
  constructor(
    readonly kind: GitErrorKind,
    message?: string,
    options?: { cause?: unknown },
  ) {
    super(message ?? kind, options);
    this.name = 'GitError';
  }
}

/** Map a port-boundary error to a pull --rebase failure kind (conflict wins, then auth). */
export function asPullError(err: unknown): PullError {
  if (err instanceof GitError) {
    return err.kind === 'conflict' ? 'conflict' : err.kind === 'auth' ? 'auth' : 'network';
  }
  return /conflict/i.test((err as Error)?.message ?? '') ? 'conflict' : 'network';
}
