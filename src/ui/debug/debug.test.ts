import { render, screen, userEvent } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { mocks } from '../testing/app-test-setup.ts';
import { DebugComponent } from './debug.ts';

test('/debug: shows the tree-like listing of the target directory and its commits, 10 at a time with "Voir 10 commits de plus"', async () => {
  const { providers } = mocks({ username: 'Camille' });
  // Local time 2026-06-10 14:05 → rendered "2026-06-10 14:05" on the commit's head line.
  const at = new Date(2026, 5, 10, 14, 5).getTime();
  const commits = Array.from({ length: 25 }, (_, i) => ({ hash: `c0${String(i).padStart(3, '0')}`, at, message: `commit ${i + 1}`, pushed: i > 4 }));
  // A multi-line commit message (one line per action): every line must be shown.
  commits[0] = { ...commits[0], message: 'commit 1\n2026 - add Dune\n2026 - move Dune to reading' };
  const tree = {
    root: 'books',
    lines: ['books', '├── 2026.md', '└── config.json'],
    commits,
    pendingMessages: ['2026 - add Foundation', '2026 - move Foundation to read'],
    config: '{\n  "implicitTags": { "source": "librairie" }\n}',
  };
  await render(DebugComponent, { providers, inputs: { tree } });

  expect(screen.getByText('Dépôt : books')).toBeTruthy();
  // The raw config.json in its own section, unhighlighted.
  expect(screen.getByText('Config')).toBeTruthy();
  expect(screen.getByTestId('debug-config').props.text ?? screen.getByTestId('debug-config')).toBeTruthy();
  expect(screen.getByText(/"implicitTags": { "source": "librairie" }/)).toBeTruthy();
  // Pending pseudo-commit at the top of the list: hash "------", date "pending", then the
  // pending action messages — the lines of the message the debounced commit will get.
  expect(screen.getByText('------  pending')).toBeTruthy();
  expect(screen.getByText('2026 - add Foundation')).toBeTruthy();
  expect(screen.getByText('2026 - move Foundation to read')).toBeTruthy();
  expect(screen.getByText('├── 2026.md')).toBeTruthy();
  expect(screen.getByText('└── config.json')).toBeTruthy();
  // Commits section: total in the title, first 10 visible — one head line (6-char hash + date)
  // then the message on its own line — older ones not yet.
  expect(screen.getByText('Commits (25)')).toBeTruthy();
  // Unpushed commits (the first 5 here) get an orange head line marked "(local)".
  expect(screen.getByText('c0000  2026-06-10 14:05  (local)')).toBeTruthy();
  expect(screen.getByText('commit 1')).toBeTruthy();
  expect(screen.getByText('2026 - add Dune')).toBeTruthy();
  expect(screen.getByText('2026 - move Dune to reading')).toBeTruthy();
  expect(screen.getByText('c0009  2026-06-10 14:05')).toBeTruthy();
  expect(screen.queryByText('c0009  2026-06-10 14:05  (local)')).toBeNull();
  expect(screen.getByText('commit 10')).toBeTruthy();
  expect(screen.queryByText('commit 11')).toBeNull();

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Voir 10 commits de plus' }));
  expect(screen.getByText('commit 20')).toBeTruthy();
  expect(screen.queryByText('commit 21')).toBeNull();

  await user.press(screen.getByRole('button', { name: 'Voir 10 commits de plus' }));
  // All 25 shown: the button is gone (beginning of history reached).
  expect(screen.getByText('commit 25')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Voir 10 commits de plus' })).toBeNull();
});

test('/debug: no pseudo-commit when nothing is pending', async () => {
  const { providers } = mocks({ username: 'Camille' });
  const tree = { root: 'books', lines: ['books'], commits: [], pendingMessages: [], config: null };
  await render(DebugComponent, { providers, inputs: { tree } });

  expect(screen.getByText('Commits (0)')).toBeTruthy();
  expect(screen.queryByText('------  pending')).toBeNull();
});
