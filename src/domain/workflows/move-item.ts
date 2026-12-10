import { Injectable, inject } from '@angular/core';
import { moveCommitMessage, reorderCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import type { PalItem, ReadStatus } from '../pal.ts';
import { isoDateLocal, moveItem, withEndedTag, withoutEndedTag, withStartedTag } from '../pal-edit.ts';
import { ClockPort } from '../ports/clock.port.ts';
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
 * Moving TO READING (à lire → en cours, or "Remettre à En cours" from finis/abandonnés) also
 * stamps the line with `[started = <today>]` (yyyy-MM-dd, local, via the ClockPort) when it
 * has none — an existing `started` tag is never overwritten. Moving READING → READ sets
 * `[ended = <today>]`, replacing an existing `ended` tag. Moving to ABANDONED removes an
 * existing `ended` tag — an abandoned book has no finish date.
 */
@Injectable()
export class MoveItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);
  private readonly clock = inject(ClockPort);

  async move(item: PalItem, target: ReadStatus, position: 'top' | 'bottom' = 'bottom'): Promise<WriteOutcome> {
    const info = await this.store.get();
    if (!info) return { ok: false, error: 'io' };
    const path = info.rootPath ? `${info.rootPath}/${item.origin.file}` : item.origin.file;
    try {
      let source = await this.git.readWorkFile(path);
      if (source === null) return { ok: false, error: 'io' };
      const today = isoDateLocal(this.clock.now());
      if (target === 'READING') {
        source = withStartedTag(source, item.origin.line, today);
      } else if (item.status === 'READING' && target === 'READ') {
        source = withEndedTag(source, item.origin.line, today);
      } else if (target === 'ABANDONED') {
        source = withoutEndedTag(source, item.origin.line);
      }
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
    const message = target === item.status ? reorderCommitMessage(item.origin.file, item.title) : moveCommitMessage(item.origin.file, item.title, target);
    this.scheduler.record(message);
    return { ok: true };
  }
}
