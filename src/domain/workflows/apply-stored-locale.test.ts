import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { Translate } from '../i18n/translate.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { LocalePort } from '../ports/locale.port.ts';
import { ApplyStoredLocale } from './apply-stored-locale.ts';
import { LoadHome } from './load-home.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: '',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

function make(config: Record<string, unknown> | null, hasConnection = true, deviceLanguage = 'fr') {
  const git = {
    readWorkFile: vi.fn().mockResolvedValue(config === null ? null : JSON.stringify(config)),
    listWorkFiles: vi.fn().mockResolvedValue([]),
  };
  const store = { get: vi.fn().mockResolvedValue(hasConnection ? INFO : null) };
  const clock = { now: () => new Date('2026-06-15T12:00:00') };
  const injector = Injector.create({
    providers: [
      ApplyStoredLocale,
      LoadHome,
      Translate,
      { provide: GitPort, useValue: git },
      { provide: ConnectionStorePort, useValue: store },
      { provide: ClockPort, useValue: clock },
      { provide: LocalePort, useValue: { deviceLanguage: () => deviceLanguage } },
    ],
  });
  return { apply: injector.get(ApplyStoredLocale), i18n: injector.get(Translate) };
}

test('ApplyStoredLocale applies a stored language over the phone language at startup', async () => {
  const { apply, i18n } = make({ language: 'en' }, true, 'fr');
  await apply.run();
  expect(i18n.locale()).toBe('en');
});

test('ApplyStoredLocale: "system" or absent field keeps the phone-language rule', async () => {
  const a = make({ language: 'system' }, true, 'fr');
  await a.apply.run();
  expect(a.i18n.locale()).toBe('fr');
  const b = make({}, true, 'de');
  await b.apply.run();
  expect(b.i18n.locale()).toBe('en');
  const c = make(null, true, 'fr');
  await c.apply.run();
  expect(c.i18n.locale()).toBe('fr');
});

test('ApplyStoredLocale without a connection (onboarding) leaves the default untouched', async () => {
  const { apply, i18n } = make(null, false, 'fr');
  await apply.run();
  expect(i18n.locale()).toBe('fr');
});
