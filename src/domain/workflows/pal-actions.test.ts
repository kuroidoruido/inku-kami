import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import type { PalItem } from '../pal.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { AddItem } from './add-item.ts';
import { EditItem } from './edit-item.ts';
import { MoveItem } from './move-item.ts';
import { WriteScheduler } from './write-scheduler.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: 'books',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

const PAL = '## TO READ\n\n- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]\n\n## READING\n\n- Le Halo ((roman))\n';

function make(palSource: string = PAL) {
  const git = {
    readWorkFile: vi.fn().mockResolvedValue(palSource),
    writeWorkFile: vi.fn().mockResolvedValue(undefined),
  };
  const store = { get: vi.fn().mockResolvedValue(INFO), getToken: vi.fn().mockResolvedValue('tok') };
  // The commit is only recorded (debounced) on the scheduler — no immediate commit/push.
  const scheduler = { record: vi.fn(), flush: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }) };
  // Fixed clock: 2026-06-10 local, for the [started = …] stamp of a à lire → en cours move.
  const clock = { now: () => new Date(2026, 5, 10, 12, 0) };
  const refresh = { notify: vi.fn() };
  const providers = [
    MoveItem,
    AddItem,
    EditItem,
    { provide: GitPort, useValue: git },
    { provide: ConnectionStorePort, useValue: store },
    { provide: WriteScheduler, useValue: scheduler },
    { provide: ClockPort, useValue: clock },
    { provide: RefreshPort, useValue: refresh },
  ];
  const injector = Injector.create({ providers: providers as never });
  return {
    moveItem: injector.get(MoveItem),
    addItem: injector.get(AddItem),
    editItem: injector.get(EditItem),
    scheduler,
    git,
    refresh,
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

test('MoveItem TO_READ → READING stamps the line with [started = <today>] (yyyy-MM-dd) and moves it', async () => {
  const { moveItem, git } = make();
  await expect(moveItem.move(SANDMAN, 'READING')).resolves.toEqual({ ok: true });
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman] [started = 2026-06-10]');
  // The stamped line landed at the end of the READING section.
  expect(written).toBe('## TO READ\n\n\n## READING\n\n- Le Halo ((roman))\n- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman] [started = 2026-06-10]\n');
});

test('MoveItem TO_READ → READING never overwrites an existing started tag', async () => {
  const pal = PAL.replace('[auteur = Neil Gaiman]', '[auteur = Neil Gaiman] [started = 2026-01-05]');
  const { moveItem, git } = make(pal);
  await moveItem.move(SANDMAN, 'READING');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('[started = 2026-01-05]');
  expect(written).not.toContain('2026-06-10');
});

test('MoveItem READING → READ stamps the line with [ended = <today>], no started tag', async () => {
  const { moveItem, git } = make();
  const halo: PalItem = { status: 'READING', title: 'Le Halo', authors: [], extra: {}, origin: { file: '2026.md', line: 7 } };
  await moveItem.move(halo, 'READ');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('- Le Halo ((roman)) [ended = 2026-06-10]');
  expect(written).not.toContain('[started');
});

test('MoveItem READING → READ overwrites an existing ended tag', async () => {
  const pal = PAL.replace('- Le Halo ((roman))', '- Le Halo ((roman)) [ended = 2026-01-05]');
  const { moveItem, git } = make(pal);
  const halo: PalItem = { status: 'READING', title: 'Le Halo', authors: [], extra: {}, origin: { file: '2026.md', line: 7 } };
  await moveItem.move(halo, 'READ');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('[ended = 2026-06-10]');
  expect(written).not.toContain('2026-01-05');
});

test('MoveItem READ → READING ("Remettre à En cours") adds [started = <today>] when absent', async () => {
  const pal = '## READ\n\n- Livre fini ((roman))\n\n## READING\n\n- Le Halo ((roman))\n';
  const { moveItem, git } = make(pal);
  const fini: PalItem = { status: 'READ', title: 'Livre fini', authors: [], extra: {}, origin: { file: '2026.md', line: 3 } };
  await moveItem.move(fini, 'READING', 'top');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('- Livre fini ((roman)) [started = 2026-06-10]');
});

test('MoveItem READ → READING keeps an existing started tag', async () => {
  const pal = '## READ\n\n- Livre fini ((roman)) [started = 2026-01-05]\n\n## READING\n\n- Le Halo ((roman))\n';
  const { moveItem, git } = make(pal);
  const fini: PalItem = { status: 'READ', title: 'Livre fini', authors: [], extra: {}, origin: { file: '2026.md', line: 3 } };
  await moveItem.move(fini, 'READING', 'top');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('[started = 2026-01-05]');
  expect(written).not.toContain('2026-06-10');
});

test('MoveItem READING → ABANDONED adds neither started nor ended', async () => {
  const { moveItem, git } = make();
  const halo: PalItem = { status: 'READING', title: 'Le Halo', authors: [], extra: {}, origin: { file: '2026.md', line: 7 } };
  await moveItem.move(halo, 'ABANDONED');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).not.toContain('[started');
  expect(written).not.toContain('[ended');
});

test('MoveItem READING → ABANDONED removes an existing ended tag', async () => {
  const pal = PAL.replace('- Le Halo ((roman))', '- Le Halo ((roman)) [started = 2026-01-05] [ended = 2026-06-10]');
  const { moveItem, git } = make(pal);
  const halo: PalItem = { status: 'READING', title: 'Le Halo', authors: [], extra: {}, origin: { file: '2026.md', line: 7 } };
  await moveItem.move(halo, 'ABANDONED');
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('- Le Halo ((roman)) [started = 2026-01-05]');
  expect(written).not.toContain('[ended');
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

test('EditItem replaces the line and records "<year> - update <title>" with the title AFTER the edit', async () => {
  const { editItem, scheduler, git } = make();
  await expect(editItem.run(SANDMAN, 'Sandman Tome 1 - Edition collector ((comics)) [auteur = Neil Gaiman] [note = 5/5]')).resolves.toEqual({ ok: true });
  const written = git.writeWorkFile.mock.calls[0][1] as string;
  expect(written).toContain('- Sandman Tome 1 - Edition collector ((comics)) [auteur = Neil Gaiman] [note = 5/5]');
  expect(written).not.toContain('- Sandman Tome 1 ((comics))');
  // The recorded message names the NEW title.
  expect(scheduler.record).toHaveBeenCalledWith('2026 - update Sandman Tome 1 - Edition collector');
});

test('EditItem.lineOf returns the raw PAL line without the dash', async () => {
  const { editItem } = make();
  await expect(editItem.lineOf(SANDMAN)).resolves.toBe('Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]');
});

test('a successful write notifies the refresh port (all mounted views reload); a failed one does not', async () => {
  const { moveItem, addItem, editItem, refresh, git } = make();
  await moveItem.move(SANDMAN, 'READING');
  await addItem.run(2026, 'Nouveau livre ((roman))', 'top');
  await editItem.run(SANDMAN, 'Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]');
  expect(refresh.notify).toHaveBeenCalledTimes(3);
  git.readWorkFile.mockResolvedValue(null); // next write fails (io)
  await expect(moveItem.move(SANDMAN, 'READ')).resolves.toEqual({ ok: false, error: 'io' });
  expect(refresh.notify).toHaveBeenCalledTimes(3);
});
