import { Injectable, inject } from '@angular/core';
import type { CopyItemOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import type { PalItem } from '../pal.ts';
import { ClipboardPort } from '../ports/clipboard.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';

/**
 * The "Copier dans le presse-papier" entry of a book's ⋮ menu on /pal: the item's raw line is
 * read back from its PAL file and put on the clipboard WITHOUT the leading "- ", in the exact
 * PAL format written in the file — so it can be pasted into the "Ajouter un livre" field to
 * add a near-identical book quickly. Nothing is committed (no file change).
 */
@Injectable()
export class CopyItem {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly clipboard = inject(ClipboardPort);

  async run(item: PalItem): Promise<CopyItemOutcome> {
    const info = await this.store.get();
    if (!info) return { ok: false, error: 'io' };
    const path = info.rootPath ? `${info.rootPath}/${item.origin.file}` : item.origin.file;
    try {
      const source = await this.git.readWorkFile(path);
      const line = source?.split('\n')[item.origin.line - 1];
      if (line === undefined) return { ok: false, error: 'io' };
      const text = line.replace(/^\s*-\s?/, '');
      await this.clipboard.setText(text);
      logInfo('pal.copyItem', 'copied', { file: item.origin.file, line: item.origin.line, title: item.title });
      return { ok: true };
    } catch (err) {
      logError('pal.copyItem', err, { file: item.origin.file, title: item.title });
      return { ok: false, error: 'io' };
    }
  }
}
