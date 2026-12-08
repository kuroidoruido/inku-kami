import { coversDate, type PalYear } from './pal.ts';

/**
 * The PAL-year selection rule (was in the /home route's palResolver): among the neighbouring
 * years' files (`pals` is indexed year-1, year, year+1), pick the one whose frontmatter range
 * covers `now` — the PAL year does not coincide with the calendar year
 * (docs/file-format.md §4) — and fall back to the calendar-year file when none does.
 */
export function pickPalYear(pals: readonly (PalYear | null)[], now: Date): PalYear | null {
  return pals.find((pal) => pal !== null && coversDate(pal, now)) ?? pals[1] ?? null;
}
