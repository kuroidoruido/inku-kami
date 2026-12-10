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

/** Section header text → status (`## TO READ` → TO_READ); unknown headers have no entry. Shared with pal-edit.ts. */
export const SECTION_STATUS: Record<string, ReadStatus> = {
  READ: 'READ',
  ABANDONED: 'ABANDONED',
  READING: 'READING',
  'TO READ': 'TO_READ',
};

/** Section header text of a status, as written in the file (`## TO READ`). Shared with pal-edit.ts. */
export const STATUS_HEADER: Record<ReadStatus, string> = {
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

/** One metadata block after the title: `((..))`, `[[..]]`, `{..}`, `[k = v]` (space before). */
const META = /\s+(?:\(\((?<t>[^)]*)\)\)|\[\[(?<s>[^\]]*)\]\]|\{(?<src>[^}]*)\}|\[(?<k>[^\]=]+)=\s*(?<v>[^\]]*)\])/g;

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
  const start = pal.frontmatter.startOfYear;
  const end = pal.frontmatter.endOfYear;
  if (!start || !end) return false;
  const day = date.toISOString().slice(0, 10);
  return day >= start && day <= end;
}
