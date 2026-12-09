import { Injector, runInInjectionContext } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { GitPort } from '../ports/git.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { AddItem } from './add-item.ts';
import { CommitAndSync } from './commit-and-sync.ts';
import { MoveItem } from './move-item.ts';
import type { PalItem } from '../pal.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: 'books',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

const PAL = '## TO READ\n\n- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]\n\n## READING\n\n- Le Halo ((roman))\n';

function make() {
  const git = {
    readWorkFile: vi.fn().mockResolvedValue(PAL),
    writeWorkFile: vi.fn().mockResolvedValue(undefined),
  };
  const store = { get: vi.fn().mockResolvedValue(INFO), getToken: vi.fn().mockResolvedValue('tok') };
  const commitAndSync = { run: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }) };
  const providers = [
    MoveItem,
    AddItem,
    { provide: GitPort, useValue: git },
    { provide: ConnectionStorePort, useValue: store },
    { provide: CommitAndSync, useValue: commitAndSync },
  ];
  const injector = Injector.create({ providers: providers as never });
  return {
    moveItem: injector.get(MoveItem),
    addItem: injector.get(AddItem),
    commitAndSync,
    git,
  };
}

const SANDMAN: PalItem = {
  status: 'TO_READ',
  title: 'Sandman Tome 1',
  authors: ['Neil Gaiman'],
  extra: {},
  origin: { file: '2026.md', line: 3 },
};

test('MoveItem names the commit "<year> - move <title> to <state>" on a state change', async () => {
  const { moveItem, commitAndSync } = make();
  await moveItem.move(SANDMAN, 'READING');
  expect(commitAndSync.run).toHaveBeenCalledWith('2026 - move Sandman Tome 1 to reading');
});

test('MoveItem names the commit "<year> - reorder <title>" when the section does not change', async () => {
  const { moveItem, commitAndSync } = make();
  await moveItem.move(SANDMAN, 'TO_READ', 'top');
  expect(commitAndSync.run).toHaveBeenCalledWith('2026 - reorder Sandman Tome 1');
});

test('AddItem names the commit "<year> - add <title>" with the title parsed from the typed line', async () => {
  const { addItem, commitAndSync } = make();
  await addItem.run(2026, 'One Piece Tome 9 ((manga)) [auteur = Eiichiro Oda]', 'bottom');
  expect(commitAndSync.run).toHaveBeenCalledWith('2026 - add One Piece Tome 9');
});
