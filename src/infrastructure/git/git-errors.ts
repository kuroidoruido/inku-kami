import { type CloneError, GitError, type PullError } from '../../domain/errors.ts';

/**
 * Map a raw isomorphic-git / expo / network failure to a domain error kind. HTTP status
 * lives in data.statusCode. These functions interpret raw errors, so they live on the
 * adapter side; the domain only ever sees the resulting kinds (domain/errors.ts).
 */
export function cloneError(err: unknown): CloneError {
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

/**
 * Map a pull --rebase failure to a domain error kind. A merge conflict (reported by
 * cherry-pick as a message matching /conflict/i) wins over any status-based mapping;
 * otherwise the cloneError mapping applies, with only 'auth' kept and everything else
 * as 'network'.
 */
export function pullError(err: unknown): PullError {
  const message = (err as Error)?.message ?? '';
  if (/conflict/i.test(message)) return 'conflict';
  const mapped = cloneError(err);
  return mapped === 'auth' ? 'auth' : 'network';
}

/**
 * Map a push failure: 401/403 mean the token can read the repo but not write to it: a
 * classic PAT without the `repo` scope, or a fine-grained PAT without "Contents: read and
 * write" on this repo. A public repo clones with no scope at all, which is why the clone
 * succeeded and only the push is denied.
 */
export function pushError(err: unknown): 'auth' | 'push-failed' {
  return cloneError(err) === 'auth' ? 'auth' : 'push-failed';
}

/**
 * The one mapping the port boundary needs: wrap any raw error as a domain {@link GitError},
 * conflict first, then the cloneError status/message mapping. The raw message is preserved
 * (the UI shows it for 'internal' failures) and the raw error rides along as `cause`.
 */
export function toGitError(err: unknown): GitError {
  const message = (err as Error)?.message ?? '';
  if (/conflict/i.test(message)) return new GitError('conflict', message, { cause: err });
  const mapped = cloneError(err);
  return new GitError(mapped === 'invalid-url' ? 'internal' : mapped, message, { cause: err });
}
