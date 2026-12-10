import { expect, test } from 'vitest';
import {
  addCommitMessage,
  colorCommitMessage,
  implicitTagCommitMessage,
  moveCommitMessage,
  reorderCommitMessage,
  updateCommitMessage,
  updateUsernameCommitMessage,
} from './commit-message.ts';

test('book action messages: "<year> - add/move/reorder <title>", year from the PAL file', () => {
  expect(addCommitMessage('2026', 'Sandman Tome 1')).toBe('2026 - add Sandman Tome 1');
  expect(moveCommitMessage('2026.md', 'Sandman Tome 1', 'READING')).toBe('2026 - move Sandman Tome 1 to reading');
  expect(moveCommitMessage('2026.md', 'Sandman Tome 1', 'READ')).toBe('2026 - move Sandman Tome 1 to read');
  expect(moveCommitMessage('2026.md', 'Sandman Tome 1', 'ABANDONED')).toBe('2026 - move Sandman Tome 1 to abandoned');
  expect(moveCommitMessage('2026.md', 'Sandman Tome 1', 'TO_READ')).toBe('2026 - move Sandman Tome 1 to to read');
  expect(reorderCommitMessage('2026.md', 'Sandman Tome 1')).toBe('2026 - reorder Sandman Tome 1');
  expect(updateCommitMessage('2026.md', 'Sandman Tome 1')).toBe('2026 - update Sandman Tome 1');
  expect(implicitTagCommitMessage('source')).toBe('implicit tag - update source');
  expect(implicitTagCommitMessage('bought-state')).toBe('implicit tag - update bought-state');
  expect(colorCommitMessage('type', 'roman')).toBe('color - update type roman');
  expect(colorCommitMessage('source', 'Kindle')).toBe('color - update source Kindle');
});

test('updateUsernameCommitMessage is the conventional chore scoped to the root, naming the username change', () => {
  expect(updateUsernameCommitMessage('')).toBe('chore(inku-kami): update username');
  expect(updateUsernameCommitMessage('apps/inku-kami')).toBe('chore(apps/inku-kami): update username');
});
