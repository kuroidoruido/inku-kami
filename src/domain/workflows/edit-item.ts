import { Injectable, inject } from '@angular/core';
import { updateCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { type PalItem, parsePal } from '../pal.ts';
import { replaceItemLine } from '../pal-edit.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { WriteScheduler } from './write-scheduler.ts';

/**
 * The "Modifier" entry of a book's ⋮ menu on /pal: `lineOf` reads the item's raw PAL line
 * (without the leading "- ") to prefill the edit modal; `run` replaces the line in its PAL
 * file at once (local-first) and RECORDS the pending change on the WriteScheduler
 * (debounced commit): "<year> - update <title>", with the title parsed from the NEW line.
 * A read/write failure of the PAL file is `io`.
 */
@Injectable()
export class EditItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);

  /** The item's raw PAL line without the leading "- ", or null when unreadable. */
  async lineOf(item: PalItem): Promise<string | null> {
    const info = await this.store.get();
    if (!info) return null;
    const path = info.rootPath ? `${info.rootPath}/${item.origin.file}` : item.origin.file;
    const source = await this.git.readWorkFile(path);
    const line = source?.split('\n')[item.origin.line - 1];
    if (line === undefined) return null;
    return line.replace(/^\s*-\s?/, '');
  }

  /** Replace the item's line with `text` (the PAL line without the dash) and record the update. */
  async run(item: PalItem, text: string): Promise<WriteOutcome> {
    const info = await this.store.get();
    if (!info) return { ok: false, error: 'io' };
    const path = info.rootPath ? `${info.rootPath}/${item.origin.file}` : item.origin.file;
    try {
      const source = await this.git.readWorkFile(path);
      if (source === null) return { ok: false, error: 'io' };
      const next = replaceItemLine(source, item.origin.line, text);
      if (next === null) return { ok: false, error: 'io' };
      await this.git.writeWorkFile(path, next);
      // The commit message names the title AFTER the edit, parsed from the new line.
      const newTitle = parsePal(`## TO READ\n\n- ${text.trim().replace(/^-\s*/, '')}\n`, item.origin.file).items[0]?.title ?? item.title;
      logInfo('pal.editItem', 'edited', { file: item.origin.file, line: item.origin.line, title: newTitle });
      this.scheduler.record(updateCommitMessage(item.origin.file, newTitle));
      return { ok: true };
    } catch (err) {
      logError('pal.editItem', err, { file: item.origin.file, line: item.origin.line });
      return { ok: false, error: 'io' };
    }
  }
}
