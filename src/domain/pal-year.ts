import { coversDate, type PalYear } from './pal.ts';

/**
 * The PAL-year selection rule (was in the /home route's palResolver): among the neighbouring
 * years' files (`pals` is indexed year-1, year, year+1), pick the one whose frontmatter range
 * covers `now` — the PAL year does not coincide with the calendar year
 * (docs/file-format.md §4) — and fall back to the calendar-year file when none does.
 */
export function pickPalYear(pals: readonly (PalYear | null)[], now: Date): PalYear | null {
  const index = pickPalYearIndex(pals, now);
  return index >= 0 ? pals[index] : null;
}

/**
 * Index into `pals` of the selected year's file (0 = year-1, 1 = year, 2 = year+1), or -1
 * when no file exists at all. The covering file wins; otherwise the calendar-year file.
 * The index also gives the year's file name (`<year>.md`), which the UI shows.
 */
export function pickPalYearIndex(pals: readonly (PalYear | null)[], now: Date): number {
  const found = pals.findIndex((pal) => pal !== null && coversDate(pal, now));
  return found >= 0 ? found : pals[1] ? 1 : -1;
}
