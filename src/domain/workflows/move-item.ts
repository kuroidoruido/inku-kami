import { Injectable, inject } from '@angular/core';
import { moveCommitMessage, reorderCommitMessage } from '../commit-message.ts';
import { moveItem, type PalItem, type ReadStatus } from '../pal.ts';
import type { WriteOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { WriteScheduler } from './write-scheduler.ts';

/**
 * A move of one book (the ⋮ menus of the Home and /pal screens): the item's line is moved in
 * its PAL file to the target section — at the top or the end of its list (`moveItem`,
 * docs/file-format.md) — and the file is written back at once (local-first). The commit is
 * only RECORDED on the WriteScheduler (debounced): its message names the action —
 * "move <title> to <state>", or "reorder <title>" when the section does not change.
 * `position` defaults to 'bottom'. A read/write failure of the PAL file is `io`.
 */
@Injectable()
export class MoveItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);

  async move(item: PalItem, target: ReadStatus, position: 'top' | 'bottom' = 'bottom'): Promise<WriteOutcome> {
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
    const message =
      target === item.status
        ? reorderCommitMessage(item.origin.file, item.title)
        : moveCommitMessage(item.origin.file, item.title, target);
    this.scheduler.record(message);
    return { ok: true };
  }
}
