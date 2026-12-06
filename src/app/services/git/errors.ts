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
