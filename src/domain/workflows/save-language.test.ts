import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { Translate } from '../i18n/translate.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { LocalePort } from '../ports/locale.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { SaveLanguage } from './save-language.ts';
import { WriteScheduler } from './write-scheduler.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: 'books',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

function make(config: Record<string, unknown> | null, deviceLanguage = 'fr') {
  const git = {
    readWorkFile: vi.fn().mockResolvedValue(config === null ? null : JSON.stringify(config)),
    writeWorkFile: vi.fn().mockResolvedValue(undefined),
  };
  const store = { get: vi.fn().mockResolvedValue(INFO), getToken: vi.fn().mockResolvedValue('tok') };
  const scheduler = { record: vi.fn() };
  const refresh = { notify: vi.fn() };
  const injector = Injector.create({
    providers: [
      SaveLanguage,
      Translate,
      { provide: GitPort, useValue: git },
      { provide: ConnectionStorePort, useValue: store },
      { provide: WriteScheduler, useValue: scheduler },
      { provide: RefreshPort, useValue: refresh },
      { provide: LocalePort, useValue: { deviceLanguage: () => deviceLanguage } },
    ],
  });
  return { save: injector.get(SaveLanguage), i18n: injector.get(Translate), git, scheduler, refresh };
}

test('SaveLanguage writes the language field, records one chore line, and switches the locale at once', async () => {
  const { save, i18n, git, scheduler, refresh } = make({ username: 'Camille' }, 'fr');
  expect(i18n.locale()).toBe('fr');
  const outcome = await save.run('en');
  expect(outcome).toEqual({ ok: true });
  expect(JSON.parse(git.writeWorkFile.mock.calls[0][1] as string)).toEqual({ username: 'Camille', language: 'en' });
  expect(git.writeWorkFile.mock.calls[0][0]).toBe('books/config.json');
  expect(scheduler.record).toHaveBeenCalledWith('chore(books): update language');
  expect(refresh.notify).toHaveBeenCalled();
  expect(i18n.locale()).toBe('en'); // no restart: the signal switched immediately
});

test('SaveLanguage stores "system" explicitly and resolves it to the phone language', async () => {
  const { save, i18n, git, scheduler } = make({ language: 'en' }, 'de');
  const outcome = await save.run('system');
  expect(outcome).toEqual({ ok: true });
  expect(JSON.parse(git.writeWorkFile.mock.calls[0][1] as string)).toEqual({ language: 'system' });
  expect(scheduler.record).toHaveBeenCalledWith('chore(books): update language');
  expect(i18n.locale()).toBe('en'); // device 'de' → en
});

test('SaveLanguage records nothing and does not rewrite the file when the choice is unchanged (still applies the locale)', async () => {
  const { save, i18n, git, scheduler, refresh } = make({ language: 'fr' });
  await save.run('fr');
  expect(scheduler.record).not.toHaveBeenCalled();
  expect(git.writeWorkFile).not.toHaveBeenCalled();
  expect(refresh.notify).not.toHaveBeenCalled();
  expect(i18n.locale()).toBe('fr');
});

test('SaveLanguage treats a missing or unknown field as system, and at the repo root scopes chore(inku-kami)', async () => {
  const git = {
    readWorkFile: vi.fn().mockResolvedValue(JSON.stringify({ language: 'klingon' })),
    writeWorkFile: vi.fn().mockResolvedValue(undefined),
  };
  const store = { get: vi.fn().mockResolvedValue({ ...INFO, rootPath: '' }) };
  const scheduler = { record: vi.fn() };
  const injector = Injector.create({
    providers: [
      SaveLanguage,
      Translate,
      { provide: GitPort, useValue: git },
      { provide: ConnectionStorePort, useValue: store },
      { provide: WriteScheduler, useValue: scheduler },
      { provide: RefreshPort, useValue: { notify: vi.fn() } },
      { provide: LocalePort, useValue: { deviceLanguage: () => 'fr-FR' } },
    ],
  });
  const save = injector.get(SaveLanguage);
  await save.run('fr'); // unknown stored value counts as system → changed → written
  expect(JSON.parse(git.writeWorkFile.mock.calls[0][1] as string)).toEqual({ language: 'fr' });
  expect(git.writeWorkFile.mock.calls[0][0]).toBe('config.json');
  expect(scheduler.record).toHaveBeenCalledWith('chore(inku-kami): update language');
});

test('SaveLanguage without connection info fails io and leaves the locale untouched', async () => {
  const store = { get: vi.fn().mockResolvedValue(null) };
  const injector = Injector.create({
    providers: [
      SaveLanguage,
      Translate,
      { provide: GitPort, useValue: { readWorkFile: vi.fn(), writeWorkFile: vi.fn() } },
      { provide: ConnectionStorePort, useValue: store },
      { provide: WriteScheduler, useValue: { record: vi.fn() } },
      { provide: RefreshPort, useValue: { notify: vi.fn() } },
      { provide: LocalePort, useValue: { deviceLanguage: () => 'fr' } },
    ],
  });
  const save = injector.get(SaveLanguage);
  const i18n = injector.get(Translate);
  expect(await save.run('en')).toEqual({ ok: false, error: 'io' });
  expect(i18n.locale()).toBe('fr');
});
