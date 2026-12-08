/**
 * Map an isomorphic-git failure to a user-facing error kind. HTTP status lives in data.statusCode.
 * Kept in this pure module (no isomorphic-git/expo imports) so Node tests can load it.
 */
export function cloneError(err: unknown): 'auth' | 'not-found' | 'network' | 'internal' {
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
 * Map a pull --rebase failure to a user-facing error kind. A merge conflict (reported by
 * cherry-pick as a message matching /conflict/i) wins over any status-based mapping; otherwise
 * the cloneError mapping applies, with only 'auth' kept and everything else as 'network'.
 */
export function pullError(err: unknown): 'conflict' | 'auth' | 'network' {
  const message = (err as Error)?.message ?? '';
  if (/conflict/i.test(message)) return 'conflict';
  const mapped = cloneError(err);
  return mapped === 'auth' ? 'auth' : 'network';
}

/**
 * Map a push failure to a user-facing error kind. 401/403 mean the token can read the
 * repo but not write to it: a classic PAT without the `repo` scope, or a fine-grained
 * PAT without "Contents: read and write" on this repo. A public repo clones with no
 * scope at all, which is why the clone succeeded and only the push is denied.
 */
export function pushError(err: unknown): 'auth' | 'push-failed' {
  return cloneError(err) === 'auth' ? 'auth' : 'push-failed';
}
