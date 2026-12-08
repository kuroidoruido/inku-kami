import { expect, test } from 'vitest';
import { defaultCommitMessage } from './commit-message.ts';

test('defaultCommitMessage scopes the chore to inku-kami at the repo root', () => {
  expect(defaultCommitMessage('')).toBe('chore(inku-kami): update');
});

test('defaultCommitMessage scopes the chore to the given subfolder', () => {
  expect(defaultCommitMessage('books')).toBe('chore(books): update');
  expect(defaultCommitMessage('second-brain/inku-kami')).toBe(
    'chore(second-brain/inku-kami): update',
  );
});
