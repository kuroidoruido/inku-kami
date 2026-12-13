import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { SaveColors } from './save-colors.ts';
import { WriteScheduler } from './write-scheduler.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: 'books',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

function make(config: Record<string, unknown> | null) {
  const git = {
    readWorkFile: vi.fn().mockResolvedValue(config === null ? null : JSON.stringify(config)),
    writeWorkFile: vi.fn().mockResolvedValue(undefined),
  };
  const store = { get: vi.fn().mockResolvedValue(INFO), getToken: vi.fn().mockResolvedValue('tok') };
  const scheduler = { record: vi.fn() };
  const refresh = { notify: vi.fn() };
  const injector = Injector.create({
    providers: [
      SaveColors,
      { provide: GitPort, useValue: git },
      { provide: ConnectionStorePort, useValue: store },
      { provide: WriteScheduler, useValue: scheduler },
      { provide: RefreshPort, useValue: refresh },
    ],
  });
  return { save: injector.get(SaveColors), git, scheduler, refresh };
}

test('SaveColors writes colors per group and records one "color - update <group> <name>" per changed entry', async () => {
  const { save, git, scheduler } = make({ username: 'Camille', colors: { type: { roman: '#FF0000' }, source: { Kindle: '#111111' } } });
  const outcome = await save.run({
    type: [
      { name: 'roman', color: '#00FF00' }, // changed
      { name: 'BD', color: '#4363d8' }, // added
      { name: 'manga', color: null }, // no color: not saved
    ],
    source: [{ name: 'Kindle', color: '#222222' }], // changed
  });
  expect(outcome).toEqual({ ok: true });
  const written = JSON.parse(git.writeWorkFile.mock.calls[0][1] as string);
  expect(written).toEqual({ username: 'Camille', colors: { type: { roman: '#00FF00', BD: '#4363d8' }, source: { Kindle: '#222222' } } });
  expect(git.writeWorkFile.mock.calls[0][0]).toBe('books/config.json');
  expect(scheduler.record.mock.calls.map((c) => c[0]).sort()).toEqual(['color - update source Kindle', 'color - update type BD', 'color - update type roman']);
});

test('SaveColors removes a deleted entry (and records the update); an empty group drops its map', async () => {
  const { save, git, scheduler } = make({ colors: { type: { manga: '#42d4f4' } }, implicitTags: { source: 'x' } });
  await save.run({ type: [{ name: 'roman', color: null }] }); // manga deleted, nothing set
  const written = JSON.parse(git.writeWorkFile.mock.calls[0][1] as string);
  expect(written).toEqual({ implicitTags: { source: 'x' } }); // colors gone, other keys kept
  expect(scheduler.record).toHaveBeenCalledWith('color - update type manga');
});

test('SaveColors records nothing when nothing changed', async () => {
  const { save, scheduler } = make({ colors: { type: { roman: '#FF0000' } } });
  await save.run({ type: [{ name: 'roman', color: '#FF0000' }] });
  expect(scheduler.record).not.toHaveBeenCalled();
});
