import { logError, logInfo } from '../logger.ts';
import type { ConnectionStorePort } from '../ports/connection-store.port.ts';
import type { GitPort } from '../ports/git.port.ts';

/** The worktree path of a repo file (`<rootPath>/<file>`, or `<file>` at the repo root); null when there is no connection. */
export async function palFilePath(store: ConnectionStorePort, file: string): Promise<string | null> {
  const info = await store.get();
  if (!info) return null;
  return info.rootPath ? `${info.rootPath}/${file}` : file;
}

export type PalEditResult = { readonly ok: true; readonly source: string; readonly next: string } | { readonly ok: false; readonly error: 'io' };

/**
 * The shared PAL-file write of the item use cases (add/move/edit): resolve the path, read the
 * file, apply `edit` to its source, write the result back and log. A missing file reads as
 * `missingSource` when given (add-item creates the year file), otherwise it is `io` — as are a
 * null edit result and any read/write failure. The commit message is NOT recorded here: it
 * depends on the specific edit, so the caller records it from the returned `next`.
 */
export async function editPalFile(
  git: GitPort,
  store: ConnectionStorePort,
  file: string,
  edit: (source: string) => string | null,
  log: { scope: string; action: string; extra?: Record<string, unknown> },
  missingSource?: string,
): Promise<PalEditResult> {
  const path = await palFilePath(store, file);
  if (path === null) return { ok: false, error: 'io' };
  try {
    const raw = await git.readWorkFile(path);
    const source = raw === null ? (missingSource ?? null) : raw;
    if (source === null) return { ok: false, error: 'io' };
    const next = edit(source);
    if (next === null) return { ok: false, error: 'io' };
    await git.writeWorkFile(path, next);
    logInfo(log.scope, log.action, { file, ...log.extra });
    return { ok: true, source, next };
  } catch (err) {
    logError(log.scope, err, { file, ...log.extra });
    return { ok: false, error: 'io' };
  }
}
