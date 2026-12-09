import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { GitPort } from '../ports/git.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { AddItem } from './add-item.ts';
import { MoveItem } from './move-item.ts';
import { WriteScheduler } from './write-scheduler.ts';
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
  // The commit is only recorded (debounced) on the scheduler — no immediate commit/push.
  const scheduler = { record: vi.fn(), flush: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }) };
  const providers = [
    MoveItem,
    AddItem,
    { provide: GitPort, useValue: git },
    { provide: ConnectionStorePort, useValue: store },
    { provide: WriteScheduler, useValue: scheduler },
  ];
  const injector = Injector.create({ providers: providers as never });
  return {
    moveItem: injector.get(MoveItem),
    addItem: injector.get(AddItem),
    scheduler,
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

test('MoveItem records "<year> - move <title> to <state>" on a state change (commit debounced, not immediate)', async () => {
  const { moveItem, scheduler } = make();
  await expect(moveItem.move(SANDMAN, 'READING')).resolves.toEqual({ ok: true });
  expect(scheduler.record).toHaveBeenCalledWith('2026 - move Sandman Tome 1 to reading');
});

test('MoveItem records "<year> - reorder <title>" when the section does not change', async () => {
  const { moveItem, scheduler } = make();
  await moveItem.move(SANDMAN, 'TO_READ', 'top');
  expect(scheduler.record).toHaveBeenCalledWith('2026 - reorder Sandman Tome 1');
});

test('AddItem records "<year> - add <title>" with the title parsed from the typed line', async () => {
  const { addItem, scheduler } = make();
  await addItem.run(2026, 'One Piece Tome 9 ((manga)) [auteur = Eiichiro Oda]', 'bottom');
  expect(scheduler.record).toHaveBeenCalledWith('2026 - add One Piece Tome 9');
});
