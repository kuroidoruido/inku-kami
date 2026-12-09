import { expect, test } from 'vitest';
import { treeLines } from './tree.ts';

test('treeLines renders a tree-style listing, sorted at every level, with connectors', () => {
  const lines = treeLines('books', ['books/2026.md', 'books/2025.md', 'books/archives/2024.md', 'books/config.json']);
  // treeLines receives paths RELATIVE to the root label, so strip the prefix here.
  const rel = ['2026.md', '2025.md', 'archives/2024.md', 'config.json'];
  expect(treeLines('books', rel)).toEqual([
    'books',
    '├── 2025.md',
    '├── 2026.md',
    '├── archives',
    '│   └── 2024.md',
    '└── config.json',
  ]);
  expect(lines[0]).toBe('books');
});

test('treeLines with no files is just the root label', () => {
  expect(treeLines('.', [])).toEqual(['.']);
});
