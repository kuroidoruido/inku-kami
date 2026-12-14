import type { PalItem } from './pal.ts';

/** A parsed tag query: the canonical field key and the value to match. */
export interface TagQuery {
  readonly key: string;
  /** `type` for `((x))`, `source` for `{x}`, `bought-state` for `[[x]]`, else the `[k = v]` key. */
  readonly marker: string;
  readonly value: string;
}

/** A matched range inside a displayed string. */
export interface TextRange {
  readonly start: number;
  readonly length: number;
}

/** One search result: the book, plus what matched (title range and/or tag). */
export interface SearchResult {
  readonly item: PalItem;
  /** Set when the query matched the title (no tag marker in the query). */
  readonly titleMatch?: TextRange;
  /** Set when the query was a tag marker that matched this item's field. */
  readonly tagMatch?: { key: string; value: string; range: TextRange };
}

/** A query that is exactly one tag marker: `((x))`, `{x}`, `[[x]]` or `[k = v]`. */
const TAG_QUERY = /^\s*(?:\(\((?<t>[^)]*)\)\)|\{(?<src>[^}]*)\}|\[\[(?<s>[^\]]*)\]\]|\[(?<k>[^\]=]+)=\s*(?<v>[^\]]*)\])\s*$/;

/** Search-side key aliases: `book-type` is the long form of the `((..))` type marker. */
const KEY_ALIASES: Record<string, string> = { 'book-type': 'type' };

/** Parse the query into a tag query, or null when it is plain text (title search). */
export function parseQuery(query: string): TagQuery | null {
  const m = TAG_QUERY.exec(query);
  if (!m) return null;
  const g = m.groups ?? {};
  if (g.t !== undefined) return { key: 'type', marker: 'type', value: g.t.trim() };
  if (g.src !== undefined) return { key: 'source', marker: 'source', value: g.src.trim() };
  if (g.s !== undefined) return { key: 'bought-state', marker: 'bought-state', value: g.s.trim() };
  const rawKey = (g.k ?? '').trim();
  return { key: KEY_ALIASES[rawKey] ?? rawKey, marker: rawKey, value: (g.v ?? '').trim() };
}

/** The item's value(s) for a canonical key, for tag matching. */
function fieldValues(item: PalItem, key: string): string[] {
  switch (key) {
    case 'type':
      return item.type ? [item.type] : [];
    case 'source':
      return item.source ? [item.source] : [];
    case 'bought-state':
      return item.boughtState ? [item.boughtState] : [];
    case 'auteur':
      return item.authors;
    case 'started':
      return item.started ? [item.started] : [];
    case 'ended':
      return item.ended ? [item.ended] : [];
    case 'note':
      return item.note ? [item.note] : [];
    case 'language':
      return item.language ? [item.language] : [];
    default: {
      const v = item.extra[key];
      return v !== undefined ? [v] : [];
    }
  }
}

/**
 * Search books by title or by tag, case-insensitive. A query that is exactly one tag marker
 * (`((x))`, `{x}`, `[[x]]`, `[k = v]`, with `book-type` ≡ `type`) matches the item's canonical
 * field by substring; any other query matches the title by substring. Returns the match ranges
 * so the UI can bold the matched text.
 */
export function searchItems(items: readonly PalItem[], query: string): SearchResult[] {
  const q = query.trim();
  if (!q) return [];
  const tag = parseQuery(q);
  const needle = (tag ? tag.value : q).toLowerCase();
  if (!needle) return [];
  const out: SearchResult[] = [];
  for (const item of items) {
    if (tag) {
      for (const fv of fieldValues(item, tag.key)) {
        const idx = fv.toLowerCase().indexOf(needle);
        if (idx >= 0) {
          out.push({ item, tagMatch: { key: tag.key, value: tag.value, range: { start: idx, length: needle.length } } });
          break;
        }
      }
    } else {
      const idx = item.title.toLowerCase().indexOf(needle);
      if (idx >= 0) out.push({ item, titleMatch: { start: idx, length: needle.length } });
    }
  }
  return out;
}
