import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { type ImplicitTagsInput, SaveImplicitTags } from './save-implicit-tags.ts';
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
      SaveImplicitTags,
      { provide: GitPort, useValue: git },
      { provide: ConnectionStorePort, useValue: store },
      { provide: WriteScheduler, useValue: scheduler },
      { provide: RefreshPort, useValue: refresh },
    ],
  });
  return { save: injector.get(SaveImplicitTags), git, scheduler, refresh };
}

const OFF: ImplicitTagsInput = {
  source: { enabled: false, value: '' },
  'bought-state': { enabled: false, value: '' },
  language: { enabled: false, value: '' },
};

test('SaveImplicitTags writes implicitTags and records one "implicit tag - update <tag>" per changed tag', async () => {
  const { save, git, scheduler, refresh } = make({ username: 'Camille', implicitTags: { source: 'librairie' } });
  const outcome = await save.run({
    ...OFF,
    source: { enabled: true, value: 'Kindle' }, // changed
    language: { enabled: true, value: 'english' }, // added
    // bought-state stays unset
  });
  expect(outcome).toEqual({ ok: true });
  expect(refresh.notify).toHaveBeenCalledTimes(1); // config write refreshes the views
  const written = JSON.parse(git.writeWorkFile.mock.calls[0][1] as string);
  expect(written).toEqual({ username: 'Camille', implicitTags: { source: 'Kindle', language: 'english' } });
  expect(git.writeWorkFile.mock.calls[0][0]).toBe('books/config.json');
  expect(scheduler.record.mock.calls.map((c) => c[0]).sort()).toEqual(['implicit tag - update language', 'implicit tag - update source']);
});

test('SaveImplicitTags removes the entry (and records the update) when the tag is unchecked', async () => {
  const { save, git, scheduler } = make({ implicitTags: { 'bought-state': 'neuf' } });
  await save.run(OFF); // all unchecked → bought-state removed
  const written = JSON.parse(git.writeWorkFile.mock.calls[0][1] as string);
  expect(written).toEqual({}); // no implicitTags left
  expect(scheduler.record).toHaveBeenCalledWith('implicit tag - update bought-state');
});

test('SaveImplicitTags records nothing when nothing changed', async () => {
  const { save, scheduler } = make({ implicitTags: { source: 'librairie' } });
  await save.run({ ...OFF, source: { enabled: true, value: 'librairie' } });
  expect(scheduler.record).not.toHaveBeenCalled();
});

test('SaveImplicitTags with no stored connection fails as io', async () => {
  const { save } = make(null);
  // Rebuild with a store that has no connection.
  const injector = Injector.create({
    providers: [
      SaveImplicitTags,
      { provide: GitPort, useValue: { readWorkFile: vi.fn(), writeWorkFile: vi.fn() } },
      { provide: ConnectionStorePort, useValue: { get: vi.fn().mockResolvedValue(null), getToken: vi.fn() } },
      { provide: WriteScheduler, useValue: { record: vi.fn() } },
      { provide: RefreshPort, useValue: { notify: vi.fn() } },
    ],
  });
  await expect(injector.get(SaveImplicitTags).run(OFF)).resolves.toEqual({ ok: false, error: 'io' });
  expect(save).toBeTruthy();
});
