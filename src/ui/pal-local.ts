import { type PalItem, parsePal, type ReadStatus } from '../domain/pal.ts';
import type { PalData } from '../domain/workflows/load-home.ts';

/**
 * The optimistic local PAL updates, shared by the home (/home) and the full-year screen
 * (/pal): they rewrite the shown PalData right away, before the file rewrite + commit +
 * pull --rebase + push ends and the real PAL is reloaded. Pure functions of the shown
 * data — no Angular, no ports, no side effects.
 */

/**
 * Move `item` (identified by its origin file+line) from its status list to `target`,
 * landing at the TOP or the END of the target list. The home always lands at the end
 * ('bottom'); the /pal move menu picks top or bottom. Returns the new PalData.
 */
export function applyLocalMove(pal: PalData, item: PalItem, target: ReadStatus, position: 'top' | 'bottom'): PalData {
  const isItem = (i: PalItem) => i.origin.file === item.origin.file && i.origin.line === item.origin.line;
  const moved: PalItem = { ...item, status: target };
  const place = (list: PalItem[]): PalItem[] => {
    const rest = list.filter((i) => !isItem(i));
    return position === 'top' ? [moved, ...rest] : [...rest, moved];
  };
  return {
    ...pal,
    read: target === 'READ' ? place(pal.read) : pal.read.filter((i) => !isItem(i)),
    abandoned: target === 'ABANDONED' ? place(pal.abandoned) : pal.abandoned.filter((i) => !isItem(i)),
    reading: target === 'READING' ? place(pal.reading) : pal.reading.filter((i) => !isItem(i)),
    toRead: target === 'TO_READ' ? place(pal.toRead) : pal.toRead.filter((i) => !isItem(i)),
  };
}

/**
 * Move `item` (identified by its origin file+line) to the INDEX `index` of `target`'s list
 * (0 = first, past the end = last) — the drag-and-drop drop of the /pal complete view. Indexes
 * are counted without the dragged item. Returns the new PalData.
 */
export function applyLocalMoveAt(pal: PalData, item: PalItem, target: ReadStatus, index: number): PalData {
  const isItem = (i: PalItem) => i.origin.file === item.origin.file && i.origin.line === item.origin.line;
  const moved: PalItem = { ...item, status: target };
  const place = (list: PalItem[]): PalItem[] => {
    const rest = list.filter((i) => !isItem(i));
    const at = Math.max(0, Math.min(index, rest.length));
    return [...rest.slice(0, at), moved, ...rest.slice(at)];
  };
  return {
    ...pal,
    read: target === 'READ' ? place(pal.read) : pal.read.filter((i) => !isItem(i)),
    abandoned: target === 'ABANDONED' ? place(pal.abandoned) : pal.abandoned.filter((i) => !isItem(i)),
    reading: target === 'READING' ? place(pal.reading) : pal.reading.filter((i) => !isItem(i)),
    toRead: target === 'TO_READ' ? place(pal.toRead) : pal.toRead.filter((i) => !isItem(i)),
  };
}

/**
 * Optimistic add ("Ajouter un livre" on /pal): parse the typed PAL line (without the dash)
 * as a synthetic `## TO READ` source and insert the new item at the top or the end of the
 * toRead list. Returns `pal` unchanged when the text parses to no item (blank line).
 */
export function applyLocalAdd(pal: PalData, text: string, position: 'top' | 'bottom'): PalData {
  if (!text.trim()) return pal;
  const parsed = parsePal(`## TO READ\n\n- ${text}\n`, `${pal.year}.md`);
  const item = parsed.items[0];
  if (!item) return pal;
  return { ...pal, toRead: position === 'top' ? [item, ...pal.toRead] : [...pal.toRead, item] };
}
