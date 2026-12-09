import { Injectable, inject } from '@angular/core';
import { addCommitMessage } from '../commit-message.ts';
import { addItemToStatus, parsePal } from '../pal.ts';
import type { SyncNowOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { CommitAndSync } from './commit-and-sync.ts';

/**
 * The "Ajouter un livre" form of /pal: the typed line (without the leading "- ") is added to
 * the TO READ pile of the shown year's PAL file — at the top of the section ("en haut de la
 * pile") or at its end ("en bas de la pile"), `addItemToStatus` — then the file is written
 * back and everything is committed and synced via {@link CommitAndSync}. A missing year file
 * is created. Blank text is rejected before touching the repo; a read/write failure is `io`.
 */
@Injectable()
export class AddItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly commitAndSync = inject(CommitAndSync);

  async run(year: number, text: string, position: 'top' | 'bottom'): Promise<SyncNowOutcome> {
    if (!text.trim()) return { ok: false, error: 'io' };
    const info = await this.store.get();
    if (!info) return { ok: false, error: 'io' };
    const path = info.rootPath ? `${info.rootPath}/${year}.md` : `${year}.md`;
    try {
      const source = (await this.git.readWorkFile(path)) ?? '';
      const next = addItemToStatus(source, text, 'TO_READ', position);
      if (next === null) return { ok: false, error: 'io' };
      await this.git.writeWorkFile(path, next);
      logInfo('pal.addItem', 'added', { file: `${year}.md`, position, text: text.trim() });
    } catch (err) {
      logError('pal.addItem', err, { file: `${year}.md`, position });
      return { ok: false, error: 'io' };
    }
    // The commit names the action: "<year> - add <title>" (the title parsed from the typed line).
    const title = parsePal(`## TO READ\n\n- ${text.trim().replace(/^-\s+/, '')}\n`, `${year}.md`).items[0]?.title ?? text.trim();
    return this.commitAndSync.run(addCommitMessage(`${year}`, title));
  }
}
