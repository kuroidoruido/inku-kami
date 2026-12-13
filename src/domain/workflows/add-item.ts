import { Injectable, inject } from '@angular/core';
import { addCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import { parsePal } from '../pal.ts';
import { addItemToStatus } from '../pal-edit.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { editPalFile } from './pal-write.ts';
import { WriteScheduler } from './write-scheduler.ts';

/**
 * The "Ajouter un livre" form of /pal: the typed line (without the leading "- ") is added to
 * the TO READ pile of the shown year's PAL file — at the top of the section ("en haut de la
 * pile") or at its end ("en bas de la pile"), `addItemToStatus` — then the file is written
 * back at once (local-first) and the commit is only RECORDED on the WriteScheduler
 * (debounced), named "<year> - add <title>". A missing year file is created. Blank text is
 * rejected before touching the repo; a read/write failure is `io`.
 */
@Injectable()
export class AddItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);
  private readonly refresh = inject(RefreshPort);

  async run(year: number, text: string, position: 'top' | 'bottom'): Promise<WriteOutcome> {
    if (!text.trim()) return { ok: false, error: 'io' };
    const file = `${year}.md`;
    const result = await editPalFile(
      this.git,
      this.store,
      file,
      (source) => addItemToStatus(source, text, 'TO_READ', position),
      { scope: 'pal.addItem', action: 'added', extra: { position, text: text.trim() } },
      '', // A missing year file is created.
    );
    if (!result.ok) return { ok: false, error: 'io' };
    this.refresh.notify();
    // The commit message names the action: "<year> - add <title>" (title parsed from the typed line).
    const title = parsePal(`## TO READ\n\n- ${text.trim().replace(/^-\s+/, '')}\n`, file).items[0]?.title ?? text.trim();
    this.scheduler.record(addCommitMessage(`${year}`, title));
    return { ok: true };
  }
}
