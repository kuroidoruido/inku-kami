/**
 * PAL (Pile À Lire) file parser — the versioned markdown format of docs/file-format.md.
 * Pure module (no isomorphic-git/expo imports) so Node tests can load it.
 */

export type ReadStatus = 'READ' | 'ABANDONED' | 'READING' | 'TO_READ';

export interface PalItem {
  /** status = section containing the item (source of truth) */
  status: ReadStatus;
  /** title: everything before the first metadata block */
  title: string;
  type?: string;
  source?: string;
  boughtState?: string;
  authors: string[];
  started?: string;
  ended?: string;
  note?: string;
  language?: string;
  /** unknown or extension keys, kebab-case preserved */
  extra: Record<string, string>;
  /** original line (1-based) and file, for diagnostics */
  origin: { file: string; line: number };
}

export interface PalYear {
  frontmatter: Record<string, string>;
  title: string;
  items: PalItem[];
}

const SECTION_STATUS: Record<string, ReadStatus> = {
  READ: 'READ',
  ABANDONED: 'ABANDONED',
  READING: 'READING',
  'TO READ': 'TO_READ',
};

/** Section header text of a status, as written in the file (`## TO READ`). */
const STATUS_HEADER: Record<ReadStatus, string> = {
  READ: 'READ',
  ABANDONED: 'ABANDONED',
  READING: 'READING',
  TO_READ: 'TO READ',
};

/**
 * The available state transitions of a PAL item: TO_READ → READING, READING → READ or
 * ABANDONED. READ and ABANDONED are terminal (no transitions from them).
 */
export const STATUS_TRANSITIONS: Record<ReadStatus, readonly ReadStatus[]> = {
  TO_READ: ['READING'],
  READING: ['READ', 'ABANDONED'],
  READ: [],
  ABANDONED: [],
};

/**
 * Move the item on line `lineNo` (1-based) of a PAL file to the section of `target` status,
 * at the TOP of its list ("en haut", first item, keeping the blank under the header) or at
 * its END ("en bas", after the last item). The line is removed from its current section; the
 * target section is created at the end of the file when absent. Returns the new file source,
 * or null when `lineNo` is not a list-item line.
 * Pure: the file editing rule of a move (docs/file-format.md).
 */
export function moveItem(
  source: string,
  lineNo: number,
  target: ReadStatus,
  position: 'top' | 'bottom',
): string | null {
  const lines = source.split('\n');
  const idx = lineNo - 1;
  if (idx < 0 || idx >= lines.length || !/^\s*-\s+/.test(lines[idx])) return null;
  const itemLine = lines[idx];
  lines.splice(idx, 1);

  // The target section, in the file with the line removed.
  let header = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = /^##\s+(.*)$/.exec(lines[i]);
    if (m && SECTION_STATUS[m[1].trim()] === target) {
      header = i;
      break;
    }
  }
  if (header < 0) {
    // No such section yet: create it at the end of the file.
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
    lines.push('', `## ${STATUS_HEADER[target]}`, '', itemLine, '');
    return lines.join('\n');
  }
  if (position === 'top') {
    // First item of the target section, keeping the blank line under the header.
    let insertAt = header + 1;
    if (insertAt < lines.length && lines[insertAt].trim() === '') insertAt++;
    lines.splice(insertAt, 0, itemLine);
    return lines.join('\n');
  }
  // End of the target section (next ## header or EOF), then back over its trailing blanks:
  // the item lands at the end of the section's list.
  let end = header + 1;
  while (end < lines.length && !/^##\s+/.test(lines[end])) end++;
  let insertAt = end;
  while (insertAt > header + 1 && lines[insertAt - 1].trim() === '') insertAt--;
  lines.splice(insertAt, 0, itemLine);
  return lines.join('\n');
}

/**
 * A state transition (the home's ⋮ menu): move the item on line `lineNo` to the END of the
 * target section. `moveItem` with position 'bottom'.
 */
export function moveItemToStatus(source: string, lineNo: number, target: ReadStatus): string | null {
  return moveItem(source, lineNo, target, 'bottom');
}

/** Local "yyyy-MM-dd" of a date, zero-padded — the `[started = …]` tag value. */
export function isoDateLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Set `[<key> = <isoDate>]` on the item line `lineNo` (1-based): replace the existing tag when
 * `overwrite` (the "en cours → finis" `ended` rule), leave the line untouched when the tag is
 * already there and `overwrite` is false (the "à lire → en cours" `started` rule — never erase
 * a started date on a mistaken move). Appends the tag at the end of the line when absent.
 * Returns the source unchanged when `lineNo` is not a list-item line. Pure.
 */
function setDateTag(source: string, lineNo: number, key: 'started' | 'ended', isoDate: string, overwrite: boolean): string {
  const lines = source.split('\n');
  const idx = lineNo - 1;
  if (idx < 0 || idx >= lines.length || !/^\s*-\s+/.test(lines[idx])) return source;
  const tag = new RegExp(`\\[\\s*${key}\\s*=[^\\]]*\\]`);
  if (tag.test(lines[idx])) {
    if (!overwrite) return source;
    lines[idx] = lines[idx].replace(tag, `[${key} = ${isoDate}]`);
  } else {
    lines[idx] = `${lines[idx].replace(/\s+$/, '')} [${key} = ${isoDate}]`;
  }
  return lines.join('\n');
}

/**
 * The "à lire → en cours" rule: append ` [started = <isoDate>]` to the item on line `lineNo`
 * (1-based). When the line already has a `started` tag it is left untouched — never overwrite
 * a started date on a mistaken move. Pure.
 */
export function withStartedTag(source: string, lineNo: number, isoDate: string): string {
  return setDateTag(source, lineNo, 'started', isoDate, false);
}

/**
 * The "en cours → finis" rule: set ` [ended = <isoDate>]` on the item on line `lineNo`
 * (1-based), REPLACING an existing `ended` tag (a re-read updates the finish date). Pure.
 */
export function withEndedTag(source: string, lineNo: number, isoDate: string): string {
  return setDateTag(source, lineNo, 'ended', isoDate, true);
}

/**
 * The "→ abandonné" rule: remove the `ended` tag from the item on line `lineNo` (1-based) —
 * an abandoned book has no finish date. No `ended` tag → the source is unchanged. Returns the
 * source unchanged when `lineNo` is not a list-item line. Pure.
 */
export function withoutEndedTag(source: string, lineNo: number): string {
  const lines = source.split('\n');
  const idx = lineNo - 1;
  if (idx < 0 || idx >= lines.length || !/^\s*-\s+/.test(lines[idx])) return source;
  lines[idx] = lines[idx].replace(/\s*\[\s*ended\s*=[^\]]*\]/, '');
  return lines.join('\n');
}

/**
 * Replace the content of the item on line `lineNo` (1-based) with `text` — the "Modifier" edit
 * of a book. `text` is the PAL line WITHOUT the leading "- " (the dash is re-added here; a
 * text that already starts with "-" is kept as-is). Returns the new file source, or null
 * when `lineNo` is not a list-item line. Pure.
 */
export function replaceItemLine(source: string, lineNo: number, text: string): string | null {
  const lines = source.split('\n');
  const idx = lineNo - 1;
  if (idx < 0 || idx >= lines.length || !/^\s*-\s+/.test(lines[idx])) return null;
  const trimmed = text.trim();
  const body = trimmed.startsWith('-') ? trimmed : `- ${trimmed}`;
  lines[idx] = body;
  return lines.join('\n');
}

/**
 * Add one item to a status section ("Ajouter un livre" on /pal): at the TOP of the section's
 * list ("en haut de la pile") or at its END ("en bas de la pile"); the section is created at
 * the end of the file when absent. `text` is the PAL line WITHOUT the leading "- " — the dash
 * is added here (a text that already starts with "-" is kept as-is). Returns the new file
 * source, or null when `text` is blank.
 */
export function addItemToStatus(
  source: string,
  text: string,
  target: ReadStatus,
  position: 'top' | 'bottom',
): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const itemLine = trimmed.startsWith('-') ? trimmed : `- ${trimmed}`;
  const lines = source.split('\n');

  let header = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = /^##\s+(.*)$/.exec(lines[i]);
    if (m && SECTION_STATUS[m[1].trim()] === target) {
      header = i;
      break;
    }
  }
  if (header < 0) {
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
    lines.push('', `## ${STATUS_HEADER[target]}`, '', itemLine, '');
    return lines.join('\n');
  }
  if (position === 'top') {
    // First item of the section, keeping the blank line under the header.
    let insertAt = header + 1;
    if (insertAt < lines.length && lines[insertAt].trim() === '') insertAt++;
    lines.splice(insertAt, 0, itemLine);
    return lines.join('\n');
  }
  // Bottom: end of the section, before its trailing blanks (as moveItemToStatus).
  let end = header + 1;
  while (end < lines.length && !/^##\s+/.test(lines[end])) end++;
  let insertAt = end;
  while (insertAt > header + 1 && lines[insertAt - 1].trim() === '') insertAt--;
  lines.splice(insertAt, 0, itemLine);
  return lines.join('\n');
}

/** One metadata block after the title: `((..))`, `[[..]]`, `{..}`, `[k = v]` (space before). */
const META =
  /\s+(?:\(\((?<t>[^)]*)\)\)|\[\[(?<s>[^\]]*)\]\]|\{(?<src>[^}]*)\}|\[(?<k>[^\]=]+)=\s*(?<v>[^\]]*)\])/g;

function parseItemLine(line: string, file: string, lineNo: number, status: ReadStatus): PalItem {
  const item: PalItem = { status, title: '', authors: [], extra: {}, origin: { file, line: lineNo } };
  const rest = line.replace(/^-\s+/, '');
  META.lastIndex = 0;
  let m = META.exec(rest);
  item.title = (m ? rest.slice(0, m.index) : rest).trim();
  while (m) {
    const g = m.groups ?? {};
    if (g.t !== undefined) item.type = g.t;
    else if (g.s !== undefined) item.boughtState = g.s;
    else if (g.src !== undefined) item.source = g.src;
    else if (g.k !== undefined) {
      const key = g.k.trim();
      const value = (g.v ?? '').trim();
      if (key === 'auteur') item.authors.push(value);
      else if (key === 'bought-state') item.boughtState = value;
      else if (key === 'type') item.type = value;
      else if (key === 'source') item.source = value;
      else if (key === 'started') item.started = value;
      else if (key === 'ended') item.ended = value;
      else if (key === 'note') item.note = value;
      else if (key === 'language') item.language = value;
      else item.extra[key] = value; // unknown keys kept as-is (forward compat)
    }
    m = META.exec(rest);
  }
  return item;
}

/** Parse one PAL file (`2026.md`). Unknown sections are ignored, per spec §6. */
export function parsePal(source: string, file: string): PalYear {
  const lines = source.split('\n');
  const pal: PalYear = { frontmatter: {}, title: '', items: [] };

  let i = 0;
  // Optional YAML frontmatter between --- lines.
  if (lines[0]?.trim() === '---') {
    for (i = 1; i < lines.length && lines[i].trim() !== '---'; i++) {
      const m = /^([^:]+):\s*(.*)$/.exec(lines[i]);
      if (m) pal.frontmatter[m[1].trim()] = m[2].trim();
    }
    i++; // skip closing ---
  }

  let status: ReadStatus | null = null;
  for (; i < lines.length; i++) {
    const line = lines[i];
    const h1 = /^#\s+(.*)$/.exec(line);
    if (h1) {
      pal.title = h1[1].trim();
      continue;
    }
    const h2 = /^##\s+(.*)$/.exec(line);
    if (h2) {
      status = SECTION_STATUS[h2[1].trim()] ?? null; // unknown sections ignored
      continue;
    }
    if (status && /^\s*-\s+/.test(line)) {
      pal.items.push(parseItemLine(line.trim(), file, i + 1, status));
    }
  }
  return pal;
}

/** Items of one status, in file order. */
export function itemsOf(pal: PalYear, status: ReadStatus): PalItem[] {
  return pal.items.filter((it) => it.status === status);
}

/**
 * Does this PAL year cover `date`? The PAL year does not coincide with the calendar year
 * (docs/file-format.md §4): its range is the frontmatter's `[startOfYear, endOfYear]`,
 * ISO dates compared lexicographically, both ends inclusive. No frontmatter range → false.
 */
export function coversDate(pal: PalYear, date: Date): boolean {
  const start = pal.frontmatter['startOfYear'];
  const end = pal.frontmatter['endOfYear'];
  if (!start || !end) return false;
  const day = date.toISOString().slice(0, 10);
  return day >= start && day <= end;
}
