import { Injectable, inject } from '@angular/core';
import { itemsOf, type PalItem, type PalYear, parsePal } from '../pal.ts';
import { pickPalYearIndex } from '../pal-year.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import type { LanguagePreference } from './save-language.ts';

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
  /** The year file's frontmatter `startOfYear` (ISO), null when absent — /pal shows 01/01/<year>. */
  startOfYear?: string | null;
  /** The year file's frontmatter `endOfYear` (ISO), null when absent — /pal shows 31/12/<year>. */
  endOfYear?: string | null;
  /** `colors.type` from config.json — the left-bar color of each book type on the lists. */
  typeColors?: Record<string, string>;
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
    return this.buildPalData(years[index >= 0 ? index : 1], index >= 0 ? pals[index] : null);
  }

  /** The PAL of one explicit year (`<root>/<year>.md`), for the year picker of /pal. */
  async palFor(year: number): Promise<PalData> {
    const source = await this.readPalSource(year);
    return this.buildPalData(year, source ? parsePal(source, `${year}.md`) : null);
  }

  /**
   * The years that have a PAL file in the repo (`<root>/<4-digit-year>.md`), most recent
   * first — the choices of the year picker on /pal.
   */
  async years(): Promise<number[]> {
    const files = await this.listYearFiles();
    return files.map((f) => Number(f.slice(f.lastIndexOf('/') + 1, -3))).sort((a, b) => b - a);
  }

  /**
   * The repo's PAL year files (`<root>/<4-digit-year>.md`), as full paths — one listing,
   * shared by years() and palValues().
   */
  private async listYearFiles(): Promise<string[]> {
    const info = await this.store.get();
    if (!info) return [];
    const prefix = info.rootPath ? `${info.rootPath}/` : '';
    return (await this.git.listWorkFiles()).filter((f) => f.startsWith(prefix) && /^\d{4}\.md$/.test(f.slice(prefix.length)));
  }

  private async buildPalData(year: number, current: PalYear | null): Promise<PalData> {
    const [tags, colors] = await Promise.all([this.implicitTags(), this.colors()]);
    return {
      year: `${year}`,
      read: current ? itemsOf(current, 'READ') : [],
      abandoned: current ? itemsOf(current, 'ABANDONED') : [],
      reading: current ? itemsOf(current, 'READING') : [],
      toRead: current ? itemsOf(current, 'TO_READ') : [],
      implicitSource: tags.source ?? null,
      startOfYear: current?.frontmatter.startOfYear ?? null,
      endOfYear: current?.frontmatter.endOfYear ?? null,
      typeColors: colors.type,
    };
  }

  /** Raw source of `<root>/<year>.md` (the PAL file of one year), or null when absent. */
  private async readPalSource(year: number): Promise<string | null> {
    const info = await this.store.get();
    if (!info) return null;
    return this.git.readWorkFile(info.rootPath ? `${info.rootPath}/${year}.md` : `${year}.md`);
  }

  /**
   * The book types used in the repo's PAL files (`<root>/<year>.md`, both the `((type))` and
   * `[type = …]` forms) — the "Type" group of /settings' "Couleurs" section. Empty when no
   * book has a type (the UI then defaults to roman/BD).
   */
  async types(): Promise<string[]> {
    return this.palValues((item) => item.type);
  }

  /**
   * The sources used in the repo's PAL files (both the `{source}` and `[source = …]` forms) —
   * the "Source" group of /settings' "Couleurs" section. Empty when no book has a source.
   */
  async sources(): Promise<string[]> {
    return this.palValues((item) => item.source);
  }

  /**
   * The bought states used in the repo's PAL files (both the `[[state]]` and
   * `[bought-state = …]` forms) — the "État d'achat" group of /settings' "Couleurs" section.
   */
  async boughtStates(): Promise<string[]> {
    return this.palValues((item) => item.boughtState);
  }

  /**
   * The languages used in the repo's PAL files (`[language = …]`) — the "Langue" group of
   * /settings' "Couleurs" section.
   */
  async languages(): Promise<string[]> {
    return this.palValues((item) => item.language);
  }

  /** All non-empty string values of one item field across the repo's PAL files, sorted. */
  private async palValues(pick: (item: PalItem) => string | undefined): Promise<string[]> {
    const files = await this.listYearFiles();
    const values = new Set<string>();
    for (const f of files) {
      const source = await this.git.readWorkFile(f);
      if (source)
        for (const item of parsePal(source, f).items) {
          const v = pick(item);
          if (v) values.add(v);
        }
    }
    return [...values].sort((a, b) => a.localeCompare(b));
  }

  /** `colors` from `<root>/config.json` — the saved color maps per group ("type", "source") of the "Couleurs" section. */
  async colors(): Promise<Record<string, Record<string, string>>> {
    const config = await this.readConfig();
    const colors = config.colors;
    if (!colors || typeof colors !== 'object') return {};
    const out: Record<string, Record<string, string>> = {};
    for (const [group, map] of Object.entries(colors as Record<string, unknown>)) {
      if (!map || typeof map !== 'object') continue;
      out[group] = Object.fromEntries(Object.entries(map as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'));
    }
    return out;
  }

  /**
   * The parsed `<root>/config.json`, or {} when there is no connection info, the file is
   * absent, or it does not parse to a JSON object — one read, shared by colors() and
   * implicitTags().
   */
  private async readConfig(): Promise<Record<string, unknown>> {
    const info = await this.store.get();
    if (!info) return {};
    const raw = await this.git.readWorkFile(info.rootPath ? `${info.rootPath}/config.json` : 'config.json');
    if (!raw) return {};
    try {
      const config: unknown = JSON.parse(raw);
      return config !== null && typeof config === 'object' ? (config as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  /**
   * `implicitTags` from `<root>/config.json` (docs/file-format.md): the default values that
   * do not need to be written on an item line. Empty object when absent or unreadable.
   * Also read by /settings to prefill the "Implicite tags" section.
   */
  async implicitTags(): Promise<Record<string, string>> {
    const config = await this.readConfig();
    const tags = config.implicitTags;
    if (!tags || typeof tags !== 'object') return {};
    return Object.fromEntries(Object.entries(tags as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'));
  }

  /**
   * `language` from `<root>/config.json`: the app-language override chosen in /settings
   * (`"system" | "fr" | "en"`). Absent, unreadable, or an unknown value → `'system'` (the
   * phone's language decides, as before this field existed).
   */
  async language(): Promise<LanguagePreference> {
    const config = await this.readConfig();
    const lang = config.language;
    return lang === 'fr' || lang === 'en' || lang === 'system' ? lang : 'system';
  }
}
