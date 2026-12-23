import { Injectable, inject } from '@angular/core';
import { itemsOf, type PalItem, parsePal } from '../pal.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { LoadHome } from './load-home.ts';

/** The type under which books without a `((type))` are grouped — grey slice. */
// The "(sans …)" group labels are message KEYS (the domain manages only keys; /stats resolves them).
export const NO_TYPE = 'stats.noType';
/** The source under which books with neither a source tag nor an implicit source are grouped. */
export const NO_SOURCE = 'stats.noSource';
/** The bought-state under which books with neither a state tag nor an implicit one are grouped. */
export const NO_BOUGHT_STATE = 'stats.noBoughtState';
/** The language under which books with neither a language tag nor an implicit one are grouped. */
export const NO_LANGUAGE = 'stats.noLanguage';
/** Every "(sans …)" label key, so the UI can tell them apart from real tag values. */
export const NO_LABEL_KEYS: ReadonlySet<string> = new Set([NO_TYPE, NO_SOURCE, NO_BOUGHT_STATE, NO_LANGUAGE]);

/** The statuses counted in the stats: the "terminated" books only (READ + ABANDONED). */
const TERMINATED: readonly ('READ' | 'ABANDONED')[] = ['READ', 'ABANDONED'];

/** One slice of the stats donut: a book type, its count in the shown scope, its color. */
export interface TypeCount {
  readonly type: string;
  readonly count: number;
  /** The `colors.type` entry for this type, grey when the type has no color. */
  readonly color: string;
}

/** One slice of a group donut (source / bought-state / language): label, count, color. */
export interface GroupCount {
  readonly label: string;
  readonly count: number;
  /** The `colors.<group>` entry for this label, grey when the group has no color for it. */
  readonly color: string;
}

/** One year of the "Lus par an" bar chart: the year and its terminated-book counts. */
export interface YearCount {
  readonly year: number;
  /** Finished books (READ) of that year file. */
  readonly read: number;
  /** Abandoned books (ABANDONED) of that year file. */
  readonly abandoned: number;
}

/** One month of the "Par mois" bar chart: the calendar month, its French initial, and the counts. */
export interface MonthCount {
  readonly year: number;
  /** Calendar month, 1-12. */
  readonly month: number;
  /** French initial of the month name (J F M A M J J A S O N D). */
  readonly label: string;
  /** Finished books (READ) bucketed in this month. */
  readonly read: number;
  /** Abandoned books (ABANDONED) bucketed in this month. */
  readonly abandoned: number;
}

/** The "Par mois" chart labels are message KEYS (`month.1`…`month.12`): the UI resolves them through Translate. */
export function monthLabelKey(month: number): string {
  return `month.${month}`;
}

/** A calendar month reference. */
export interface MonthRef {
  readonly year: number;
  /** 1-12. */
  readonly month: number;
}

/**
 * Every calendar month from `month(startISO)` to `month(endISO)` INCLUSIVE — 12 for a full
 * default year, fewer for a shorter range (2025-07-01..2025-12-31 → 6), more when the range
 * spans a year boundary (2025-02-15..2026-02-14 → 13). An invalid range (start > end, ISO
 * lexicographic compare) yields an empty list.
 */
export function monthsBetween(startISO: string, endISO: string): MonthRef[] {
  if (startISO > endISO) return [];
  const [sy, sm] = startISO.split('-').map(Number);
  const [ey, em] = endISO.split('-').map(Number);
  const out: MonthRef[] = [];
  let y = sy;
  let m = sm;
  while (y < ey || (y === ey && m <= em)) {
    out.push({ year: y, month: m });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

/**
 * The distributable item fields beyond the type: PAL field, config `colors.<group>` key and
 * `implicitTags.<key>` key, and the grey label when the book has neither tag nor implicit value.
 */
const GROUPS = [
  { field: 'source', key: 'source', noLabel: NO_SOURCE, pick: (i: PalItem) => i.source },
  { field: 'boughtState', key: 'bought-state', noLabel: NO_BOUGHT_STATE, pick: (i: PalItem) => i.boughtState },
  { field: 'language', key: 'language', noLabel: NO_LANGUAGE, pick: (i: PalItem) => i.language },
] as const;

/** The stats of one scope (a year or "all"), as resolved for the /stats screen. */
export interface StatsData {
  /** The shown scope: a year number, or 'all' for the aggregate over every year file. */
  readonly scope: number | 'all';
  /** Per-type counts, alphabetical by type; color from colors.type, grey fallback. */
  readonly types: TypeCount[];
  /** Per-source counts, alphabetical; effective source = tag ?? implicitTags.source; colors.source. */
  readonly sources: GroupCount[];
  /** Per-bought-state counts, alphabetical; effective = tag ?? implicitTags["bought-state"]; colors["bought-state"]. */
  readonly boughtStates: GroupCount[];
  /** Per-language counts, alphabetical; effective = tag ?? implicitTags.language; colors.language. */
  readonly languages: GroupCount[];
  /** Total book count of the scope (sum of the per-type counts). */
  readonly total: number;
  /** Finished books (READ) of the scope — the "livres finis" count of the /stats first section. */
  readonly readCount: number;
  /** Abandoned books (ABANDONED) of the scope — the "livres abandonnés" count. */
  readonly abandonedCount: number;
  /** The shown range's start, ISO "yyyy-MM-dd" — min startOfYear in all-mode, default 01/01/<year>. */
  readonly startOfYear: string;
  /** The shown range's end, ISO "yyyy-MM-dd" — max endOfYear in all-mode, default 31/12/<year>. */
  readonly endOfYear: string;
  /**
   * Per-year terminated counts for the "Lus par an" bar chart — populated ONLY in all-mode
   * (one entry per `<year>.md` file, ascending by year; empty for a single-year scope).
   */
  readonly perYear: readonly YearCount[];
  /**
   * Per-month terminated counts for the "Par mois" bar chart — populated ONLY for a single-year
   * scope (every calendar month of [startOfYear, endOfYear] inclusive, ascending; empty in
   * all-mode). Bucketing: a book's date is `ended ?? started`; undated books and dates outside
   * the range are excluded (they still count in the totals/donuts).
   */
  readonly perMonth: readonly MonthCount[];
}

/** Grey slice color when a type has no `colors.type` entry (or no type at all). */
export const GREY = '#9e9ea6';

/**
 * Loads the /stats screen's data: per-type book counts over one PAL year file or over every
 * `<year>.md` of the repo ("all"), the shown range's bounds (min start / max end in all-mode),
 * and the slice colors from `colors.type` of config.json (via LoadHome.colors). `statsFor` is
 * pure data: the donut's angles are computed in the UI layer (donutSlices).
 */
@Injectable()
export class LoadStats {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly loadHome = inject(LoadHome);

  /**
   * The stats of one scope: `statsFor(2026)` counts the TERMINATED books (READ + ABANDONED)
   * of `2026.md`, `statsFor('all')` sums every `<year>.md` file of the repo. Bounds: the
   * file's frontmatter startOfYear/endOfYear, defaulting to 01/01/<year> and 31/12/<year>;
   * in all-mode the minimum start and the maximum end across all files.
   */
  async statsFor(scope: number | 'all'): Promise<StatsData> {
    const files = await this.listYearFiles();
    const wanted = scope === 'all' ? files : files.filter((f) => f.endsWith(`/${scope}.md`) || f === `${scope}.md`);
    // Each file paired with its year (from the file name) and its parsed PAL.
    const parsed = await Promise.all(
      wanted.map(async (f) => {
        const source = await this.git.readWorkFile(f);
        return { year: Number(f.slice(f.lastIndexOf('/') + 1, -3)), pal: source ? parsePal(source, f) : null };
      }),
    );
    const present = parsed.filter((p): p is { year: number; pal: NonNullable<typeof p.pal> } => p.pal !== null);

    const [allColors, implicit] = await Promise.all([this.loadHome.colors(), this.loadHome.implicitTags()]);
    const counts = new Map<string, number>();
    const groupCounts = GROUPS.map(() => new Map<string, number>());
    let readCount = 0;
    let abandonedCount = 0;
    // Per-year terminated counts for the "Lus par an" chart (all-mode only).
    const perYear: YearCount[] = [];
    for (const { year, pal } of present) {
      let yearRead = 0;
      let yearAbandoned = 0;
      // Terminated books only: READ + ABANDONED; READING and TO_READ are out of scope.
      for (const status of TERMINATED) {
        const items = itemsOf(pal, status);
        if (status === 'READ') {
          readCount += items.length;
          yearRead += items.length;
        } else {
          abandonedCount += items.length;
          yearAbandoned += items.length;
        }
        for (const item of items) {
          const type = item.type ?? NO_TYPE;
          counts.set(type, (counts.get(type) ?? 0) + 1);
          for (const [g, map] of GROUPS.map((g, i) => [g, groupCounts[i]] as const)) {
            // Effective value: the explicit tag, else the group's implicit tag, else the grey label.
            const value = g.pick(item) ?? implicit[g.key] ?? g.noLabel;
            map.set(value, (map.get(value) ?? 0) + 1);
          }
        }
      }
      perYear.push({ year, read: yearRead, abandoned: yearAbandoned });
    }
    perYear.sort((a, b) => a.year - b.year);
    const colors = allColors.type ?? {};
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const types: TypeCount[] = [...counts.entries()]
      .map(([type, count]) => ({ type, count, color: colors[type] ?? GREY }))
      .sort((a, b) => a.type.localeCompare(b.type));
    const groups: GroupCount[][] = GROUPS.map((g, i) => {
      const groupColors = allColors[g.key] ?? {};
      return [...groupCounts[i].entries()]
        .map(([label, count]) => ({ label, count, color: groupColors[label] ?? GREY }))
        .sort((a, b) => a.label.localeCompare(b.label));
    });

    let startOfYear: string;
    let endOfYear: string;
    if (scope === 'all') {
      // Per-file defaults FIRST: a file without startOfYear counts as <year>-01-01, without
      // endOfYear as <year>-12-31; THEN the min start / max end across all files.
      const year = this.firstYear(files);
      const starts = present.map((p) => p.pal.frontmatter.startOfYear ?? `${p.year}-01-01`);
      const ends = present.map((p) => p.pal.frontmatter.endOfYear ?? `${p.year}-12-31`);
      startOfYear = starts.length > 0 ? starts.sort()[0] : `${year}-01-01`;
      endOfYear = ends.length > 0 ? ends.sort().slice(-1)[0] : `${year}-12-31`;
    } else {
      const pal = present[0]?.pal;
      startOfYear = pal?.frontmatter.startOfYear ?? `${scope}-01-01`;
      endOfYear = pal?.frontmatter.endOfYear ?? `${scope}-12-31`;
    }
    // "Par mois" chart data: single-year scope only. Every month of the range (bounds INCLUSIVE,
    // ISO lexicographic compare), each book bucketed by its YYYY-MM date prefix (ended ?? started);
    // undated or out-of-range books are excluded here (still counted in the totals/donuts).
    const perMonth: MonthCount[] = [];
    if (scope !== 'all') {
      const months = monthsBetween(startOfYear, endOfYear);
      const buckets = new Map<string, { read: number; abandoned: number }>(
        months.map((m) => [`${m.year}-${String(m.month).padStart(2, '0')}`, { read: 0, abandoned: 0 }]),
      );
      const pal = present[0]?.pal;
      if (pal) {
        for (const status of TERMINATED) {
          for (const item of itemsOf(pal, status)) {
            const date = item.ended ?? item.started;
            if (!date || date < startOfYear || date > endOfYear) continue;
            const bucket = buckets.get(date.slice(0, 7));
            if (!bucket) continue;
            if (status === 'READ') bucket.read += 1;
            else bucket.abandoned += 1;
          }
        }
      }
      for (const m of months) {
        const bucket = buckets.get(`${m.year}-${String(m.month).padStart(2, '0')}`) ?? { read: 0, abandoned: 0 };
        perMonth.push({ year: m.year, month: m.month, label: monthLabelKey(m.month), read: bucket.read, abandoned: bucket.abandoned });
      }
    }
    return {
      scope,
      types,
      sources: groups[0],
      boughtStates: groups[1],
      languages: groups[2],
      total,
      readCount,
      abandonedCount,
      startOfYear,
      endOfYear,
      perYear: scope === 'all' ? perYear : [],
      perMonth,
    };
  }

  /** The years that have a PAL file, most recent first — the /stats year picker's choices. */
  years(): Promise<number[]> {
    return this.loadHome.years();
  }

  /**
   * The repo's PAL year files (`<root>/<4-digit-year>.md`), as full paths — same listing as
   * LoadHome's years()/palValues(), repeated here so the domain rule stays self-contained.
   */
  private async listYearFiles(): Promise<string[]> {
    const info = await this.store.get();
    if (!info) return [];
    const prefix = info.rootPath ? `${info.rootPath}/` : '';
    return (await this.git.listWorkFiles()).filter((f) => f.startsWith(prefix) && /^\d{4}\.md$/.test(f.slice(prefix.length)));
  }

  /** The most recent year among the year files, for the all-mode default bounds. */
  private firstYear(files: string[]): number {
    const years = files.map((f) => Number(f.slice(f.lastIndexOf('/') + 1, -3))).sort((a, b) => b - a);
    return years[0] ?? new Date().getFullYear();
  }
}
