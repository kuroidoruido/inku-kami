import { Injectable, inject } from '@angular/core';
import { moveCommitMessage, reorderCommitMessage } from '../commit-message.ts';
import { moveItem, type PalItem, type ReadStatus } from '../pal.ts';
import type { SyncNowOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { CommitAndSync } from './commit-and-sync.ts';

/**
 * A move of one book (the ⋮ menus of the Home and /pal screens): the item's line is moved in
 * its PAL file to the target section — at the top or the end of its list (`moveItem`,
 * docs/file-format.md) — the file is written back, then everything is committed and synced
 * via {@link CommitAndSync}. `position` defaults to 'bottom' (a state transition lands at
 * the end of the target section). The outcome is the commit-and-sync one; a read/write
 * failure of the PAL file is `io`.
 */
@Injectable()
export class MoveItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly commitAndSync = inject(CommitAndSync);

  async move(item: PalItem, target: ReadStatus, position: 'top' | 'bottom' = 'bottom'): Promise<SyncNowOutcome> {
    const info = await this.store.get();
    if (!info) return { ok: false, error: 'io' };
    const path = info.rootPath ? `${info.rootPath}/${item.origin.file}` : item.origin.file;
    try {
      const source = await this.git.readWorkFile(path);
      if (source === null) return { ok: false, error: 'io' };
      const next = moveItem(source, item.origin.line, target, position);
      if (next === null) return { ok: false, error: 'io' };
      await this.git.writeWorkFile(path, next);
      logInfo('pal.moveItem', 'moved', {
        file: item.origin.file,
        line: item.origin.line,
        title: item.title,
        target,
        position,
      });
    } catch (err) {
      logError('pal.moveItem', err, { file: item.origin.file, title: item.title, target, position });
      return { ok: false, error: 'io' };
    }
    // The commit names the action: "move <title> to <state>", or "reorder <title>" when the
    // target section is the item's own (top/bottom move, no state change).
    const message =
      target === item.status
        ? reorderCommitMessage(item.origin.file, item.title)
        : moveCommitMessage(item.origin.file, item.title, target);
    return this.commitAndSync.run(message);
  }
}
