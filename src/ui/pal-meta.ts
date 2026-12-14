import type { PalItem } from '../domain/pal.ts';

/**
 * "auteur(s), type, source" — the meta line under a PAL item's title; empty string when
 * there is none. The source is shown only when it differs from the implicit `source` of
 * config.json's implicitTags. Shared by the home and the full-year screens.
 */
export function palMetaLine(item: PalItem, implicitSource: string | null): string {
  const source = item.source && item.source !== implicitSource ? item.source : '';
  return [item.authors.join(', '), item.type, source].filter((part) => part).join(', ');
}

/**
 * The color of an item's left bar (home + /pal lists): the `colors.type` entry of its book
 * type, or null when the type has no color (the bar is then transparent).
 */
export function itemBarColor(item: PalItem, typeColors: Record<string, string> | undefined): string | null {
  return (item.type && typeColors?.[item.type]) || null;
}

/**
 * The item's started/ended dates as "yyyy-MM-dd -> yyyy-MM-dd" (the tags are stored ISO).
 * Empty when neither is present; a missing side is simply omitted — "yyyy-MM-dd ->" and
 * "-> yyyy-MM-dd" are valid. Shared by /pal and /search rows.
 */
export function palDatesLine(item: PalItem): string {
  const s = item.started ?? '';
  const e = item.ended ?? '';
  if (s && e) return `${s} -> ${e}`;
  if (s) return `${s} ->`;
  if (e) return `-> ${e}`;
  return '';
}
