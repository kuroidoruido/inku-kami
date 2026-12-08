import { Injectable, inject } from '@angular/core';
import { itemsOf, parsePal, type PalItem } from '../pal.ts';
import { pickPalYearIndex } from '../pal-year.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';

/**
 * The resolved PAL data of the current year (handed to the screens' `pal` input): among the
 * neighbouring years' files, the one whose frontmatter range covers today — falling back to
 * the calendar-year file when none does (pal-year.ts) — plus the implicit `source` tag of
 * config.json.
 */
export interface PalData {
  /** The current PAL year's file name without the .md extension, e.g. "2026". */
  year: string;
  /** READ items ("finis") of the current PAL year's file. */
  read: PalItem[];
  /** ABANDONED items of the current PAL year's file. */
  abandoned: PalItem[];
  /** READING items ("en cours") of the current PAL year's file. */
  reading: PalItem[];
  /** TO_READ items ("à lire") of the current PAL year's file. */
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
    const index = pickPalYearIndex(pals, now);
    const current = index >= 0 ? pals[index] : null;
    const tags = await this.readImplicitTags();
    return {
      year: `${years[index >= 0 ? index : 1]}`,
      read: current ? itemsOf(current, 'READ') : [],
      abandoned: current ? itemsOf(current, 'ABANDONED') : [],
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
