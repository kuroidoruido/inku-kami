import type { ReadStatus } from './pal.ts';

/**
 * The app's commit messages. Kept in this pure module (no isomorphic-git/expo imports) so
 * Node tests can load it.
 *
 * Book actions get a descriptive message (docs/navigation.md): `<year> - add <title>`,
 * `<year> - move <title> to <state>`, `<year> - reorder <title>` — the year is the PAL file's
 * (`2026.md` → `2026`). Everything else (username, repo settings, empty syncs) keeps the
 * default conventional-commit message.
 *
 * Future (tag editing, not implemented yet): `<year> - update <title> <tag> to <value>`.
 * If actions ever get batched into one commit (amend), the FIRST action's message names it.
 */

/** The status word of a "move to <state>" message: the raw English key, spaces for TO READ. */
const STATUS_WORD: Record<ReadStatus, string> = {
  READ: 'read',
  READING: 'reading',
  ABANDONED: 'abandoned',
  TO_READ: 'to read',
};

/** The PAL year of an item's file: `2026.md` → `2026`. */
function yearOf(file: string): string {
  return file.replace(/\.md$/, '');
}

/** `<year> - add <title>` — the "Ajouter un livre" action. */
export function addCommitMessage(year: string, title: string): string {
  return `${year} - add ${title}`;
}

/** `<year> - move <title> to <state>` — a state transition (raw English status key). */
export function moveCommitMessage(file: string, title: string, target: ReadStatus): string {
  return `${yearOf(file)} - move ${title} to ${STATUS_WORD[target]}`;
}

/** `<year> - reorder <title>` — a move within the same section (top/bottom), no state change. */
export function reorderCommitMessage(file: string, title: string): string {
  return `${yearOf(file)} - reorder ${title}`;
}

/** `<year> - update <title>` — the "Modifier" edit of a book (`title` = the title AFTER the edit). */
export function updateCommitMessage(file: string, title: string): string {
  return `${yearOf(file)} - update ${title}`;
}

/** `implicit tag - update <tag>` — an implicitTags entry of config.json changed (set or removed). */
export function implicitTagCommitMessage(tag: string): string {
  return `implicit tag - update ${tag}`;
}

/** `color - update <group> <name>` — a colors.<group> entry of config.json changed (set, changed, or removed). */
export function colorCommitMessage(group: string, name: string): string {
  return `color - update ${group} ${name}`;
}

/**
 * The username change's commit message: a conventional-commit `chore` scoped to the Inku
 * Kami root inside the repo — `chore(inku-kami): update username` at the repo root,
 * `chore(<rootPath>): update username` in a subfolder of a larger repo (docs/archi.md).
 * (There is no generic "chore(…): update" anymore: book actions carry their own
 * "<year> - …" messages, and the Sync button commits with the pending action messages.)
 */
export function updateUsernameCommitMessage(rootPath: string): string {
  return `chore(${rootPath || 'inku-kami'}): update username`;
}

/**
 * The app-language change's commit message: same conventional-commit `chore` scope as the
 * username — `chore(inku-kami): update language` at the repo root, `chore(<rootPath>): update
 * language` in a subfolder.
 */
export function languageCommitMessage(rootPath: string): string {
  return `chore(${rootPath || 'inku-kami'}): update language`;
}
