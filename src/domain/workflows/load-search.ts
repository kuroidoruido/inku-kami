import { Injectable, inject } from '@angular/core';
import { type PalItem, parsePal } from '../pal.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';

/**
 * Loads every book of the library for the /search view: all `<year>.md` files of the repo
 * (same listing rule as LoadHome.years / LoadStats.listYearFiles), parsed and flattened into
 * one item list across all statuses.
 */
@Injectable()
export class LoadSearch {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);

  /** All items of every `<year>.md` file, ordered by file then line. */
  async allItems(): Promise<PalItem[]> {
    const info = await this.store.get();
    if (!info) return [];
    const prefix = info.rootPath ? `${info.rootPath}/` : '';
    const files = (await this.git.listWorkFiles()).filter((f) => f.startsWith(prefix) && /^\d{4}\.md$/.test(f.slice(prefix.length))).sort();
    const items: PalItem[] = [];
    for (const f of files) {
      const source = await this.git.readWorkFile(f);
      if (source) items.push(...parsePal(source, f).items);
    }
    return items;
  }
}
