import { Injectable, inject } from '@angular/core';
import { moveCommitMessage, reorderCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import type { PalItem, ReadStatus } from '../pal.ts';
import { isoDateLocal, moveItem, moveItemAtIndex, withEndedTag, withoutEndedTag, withStartedTag } from '../pal-edit.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { editPalFile } from './pal-write.ts';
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
  private readonly refresh = inject(RefreshPort);

  /**
   * `position` is 'top' | 'bottom' (the ⋮ menus) or a numeric INDEX of the target section's
   * list (0 = first), the drag-and-drop drop of the /pal complete view.
   */
  async move(item: PalItem, target: ReadStatus, position: 'top' | 'bottom' | number = 'bottom'): Promise<WriteOutcome> {
    const today = isoDateLocal(this.clock.now());
    const result = await editPalFile(
      this.git,
      this.store,
      item.origin.file,
      // The move-specific part: the date-tag rules, then the line move itself.
      (source) => {
        let next = source;
        if (target === 'READING') {
          next = withStartedTag(next, item.origin.line, today);
        } else if (item.status === 'READING' && target === 'READ') {
          next = withEndedTag(next, item.origin.line, today);
        } else if (target === 'ABANDONED') {
          next = withoutEndedTag(next, item.origin.line);
        }
        return typeof position === 'number' ? moveItemAtIndex(next, item.origin.line, target, position) : moveItem(next, item.origin.line, target, position);
      },
      { scope: 'pal.moveItem', action: 'moved', extra: { line: item.origin.line, title: item.title, target, position } },
    );
    if (!result.ok) return { ok: false, error: 'io' };
    this.refresh.notify();
    const message = target === item.status ? reorderCommitMessage(item.origin.file, item.title) : moveCommitMessage(item.origin.file, item.title, target);
    this.scheduler.record(message);
    return { ok: true };
  }
}
