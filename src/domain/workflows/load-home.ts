import { Injectable, inject } from '@angular/core';
import { itemsOf, parsePal, type PalItem } from '../pal.ts';
import { pickPalYear } from '../pal-year.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';

/**
 * The home screen's resolved PAL data (handed to HomeComponent's `pal` input): among the
 * neighbouring years' files, the one whose frontmatter range covers today — falling back to
 * the calendar-year file when none does (pal-year.ts) — plus the implicit `source` tag of
 * config.json.
 */
export interface PalData {
  /** READING items of the current PAL year's file. */
  reading: PalItem[];
  /** TO_READ items of the current PAL year's file. */
  toRead: PalItem[];
  /** `implicitTags.source` from config.json: the source value not worth displaying. */
  implicitSource: string | null;
}

/**
 * Loads what the /home route resolves before it activates: the PAL of the covering year and
 * the implicit tags. `now` comes from the ClockPort, never from `new Date()`.
 */
@Injectable()
export class LoadHome {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly clock = inject(ClockPort);

  async pal(): Promise<PalData> {
    const now = this.clock.now();
    const year = now.getFullYear();
    const years = [year - 1, year, year + 1];
    const sources = await Promise.all(years.map((y) => this.readPalSource(y)));
    const pals = sources.map((source, i) => (source ? parsePal(source, `${years[i]}.md`) : null));
    const current = pickPalYear(pals, now);
    const tags = await this.readImplicitTags();
    return {
      reading: current ? itemsOf(current, 'READING') : [],
      toRead: current ? itemsOf(current, 'TO_READ') : [],
      implicitSource: tags['source'] ?? null,
    };
  }

  /** Raw source of `<root>/<year>.md` (the PAL file of one year), or null when absent. */
  private async readPalSource(year: number): Promise<string | null> {
    const info = await this.store.get();
    if (!info) return null;
    return this.git.readWorkFile(info.rootPath ? `${info.rootPath}/${year}.md` : `${year}.md`);
  }

  /**
   * `implicitTags` from `<root>/config.json` (docs/file-format.md): the default values that
   * do not need to be written on an item line. Empty object when absent or unreadable.
   */
  private async readImplicitTags(): Promise<Record<string, string>> {
    const info = await this.store.get();
    if (!info) return {};
    const raw = await this.git.readWorkFile(info.rootPath ? `${info.rootPath}/config.json` : 'config.json');
    if (!raw) return {};
    let config: Record<string, unknown>;
    try {
      config = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
    const tags = config['implicitTags'];
    if (!tags || typeof tags !== 'object') return {};
    return Object.fromEntries(
      Object.entries(tags as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  }
}
