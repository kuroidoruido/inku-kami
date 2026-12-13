import { Injectable, inject } from '@angular/core';
import { itemsOf, parsePal } from '../pal.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { LoadHome } from './load-home.ts';

/** The type under which books without a `((type))` are grouped — grey slice. */
export const NO_TYPE = '(sans type)';

/** The statuses counted in the stats: the "terminated" books only (READ + ABANDONED). */
const TERMINATED: readonly ('READ' | 'ABANDONED')[] = ['READ', 'ABANDONED'];

/** One slice of the stats donut: a book type, its count in the shown scope, its color. */
export interface TypeCount {
  readonly type: string;
  readonly count: number;
  /** The `colors.type` entry for this type, grey when the type has no color. */
  readonly color: string;
}

/** The stats of one scope (a year or "all"), as resolved for the /stats screen. */
export interface StatsData {
  /** The shown scope: a year number, or 'all' for the aggregate over every year file. */
  readonly scope: number | 'all';
  /** Per-type counts, most frequent first (ties alphabetical); color from colors.type, grey fallback. */
  readonly types: TypeCount[];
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

    const counts = new Map<string, number>();
    let readCount = 0;
    let abandonedCount = 0;
    for (const { pal } of present) {
      // Terminated books only: READ + ABANDONED; READING and TO_READ are out of scope.
      for (const status of TERMINATED) {
        const items = itemsOf(pal, status);
        if (status === 'READ') readCount += items.length;
        else abandonedCount += items.length;
        for (const item of items) {
          const type = item.type ?? NO_TYPE;
          counts.set(type, (counts.get(type) ?? 0) + 1);
        }
      }
    }
    const colors = (await this.loadHome.colors()).type ?? {};
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const types: TypeCount[] = [...counts.entries()]
      .map(([type, count]) => ({ type, count, color: colors[type] ?? GREY }))
      .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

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
    return { scope, types, total, readCount, abandonedCount, startOfYear, endOfYear };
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
