/**
 * PAL line-editing operations — pure edits of a PAL file's source (docs/file-format.md):
 * moveItem / moveItemToStatus, the date-tag rules (withStartedTag / withEndedTag /
 * withoutEndedTag via setDateTag), replaceItemLine, addItemToStatus, isoDateLocal.
 * The format model and parser stay in pal.ts; this module imports only its maps and types.
 * Pure module (no isomorphic-git/expo imports) so Node tests can load it.
 */

import { type ReadStatus, SECTION_STATUS, STATUS_HEADER } from './pal.ts';

/**
 * Move the item on line `lineNo` (1-based) of a PAL file to the section of `target` status,
 * at the TOP of its list ("en haut", first item, keeping the blank under the header) or at
 * its END ("en bas", after the last item). The line is removed from its current section; the
 * target section is created at the end of the file when absent. Returns the new file source,
 * or null when `lineNo` is not a list-item line.
 * Pure: the file editing rule of a move (docs/file-format.md).
 */
export function moveItem(source: string, lineNo: number, target: ReadStatus, position: 'top' | 'bottom'): string | null {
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
 * Move the item on line `lineNo` (1-based) of a PAL file to the section of `target` status,
 * at the INDEX `index` of its list (0 = first item, before the current first; `index` past the
 * end = after the last item) — the drag-and-drop drop of the /pal complete view. The line is
 * removed from its current section (indexes are counted WITHOUT the dragged item); the target
 * section is created at the end of the file when absent. Returns the new file source, or null
 * when `lineNo` is not a list-item line. Pure.
 */
export function moveItemAtIndex(source: string, lineNo: number, target: ReadStatus, index: number): string | null {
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
  // The item lines of the target section, in order (the dragged line is already removed).
  let end = header + 1;
  while (end < lines.length && !/^##\s+/.test(lines[end])) end++;
  const itemLines: number[] = [];
  for (let i = header + 1; i < end; i++) if (/^\s*-\s+/.test(lines[i])) itemLines.push(i);
  const at = Math.max(0, Math.min(index, itemLines.length));
  let insertAt: number;
  if (itemLines.length === 0) {
    insertAt = header + 1;
    if (insertAt < lines.length && lines[insertAt].trim() === '') insertAt++;
  } else if (at >= itemLines.length) {
    insertAt = itemLines[itemLines.length - 1] + 1;
  } else {
    insertAt = itemLines[at];
  }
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
export function addItemToStatus(source: string, text: string, target: ReadStatus, position: 'top' | 'bottom'): string | null {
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
