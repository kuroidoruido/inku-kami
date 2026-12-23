import { Injector, runInInjectionContext, signal } from '@angular/core';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import type { ConnectionInfo } from '../../domain/connection.ts';
import { Translate } from '../../domain/i18n/translate.ts';
import { AppInfoPort } from '../../domain/ports/app-info.port.ts';
import { ClockPort } from '../../domain/ports/clock.port.ts';
import { ConnectionStorePort } from '../../domain/ports/connection-store.port.ts';
import { GitPort } from '../../domain/ports/git.port.ts';
import { LocalePort } from '../../domain/ports/locale.port.ts';
import { ToastPort } from '../../domain/ports/toast.port.ts';
import { AddItem } from '../../domain/workflows/add-item.ts';
import { ApplyStoredLocale } from '../../domain/workflows/apply-stored-locale.ts';
import { CloneRepo } from '../../domain/workflows/clone-repo.ts';
import { CommitAndSync } from '../../domain/workflows/commit-and-sync.ts';
import { CopyItem } from '../../domain/workflows/copy-item.ts';
import { EditItem } from '../../domain/workflows/edit-item.ts';
import { InitUsername } from '../../domain/workflows/init-username.ts';
import { Introspect } from '../../domain/workflows/introspect.ts';
import { LastSync } from '../../domain/workflows/last-sync.ts';
import { LoadHome, type PalData } from '../../domain/workflows/load-home.ts';
import { LoadSearch } from '../../domain/workflows/load-search.ts';
import { LoadStats } from '../../domain/workflows/load-stats.ts';
import { MoveItem } from '../../domain/workflows/move-item.ts';
import { SaveColors } from '../../domain/workflows/save-colors.ts';
import { SaveImplicitTags } from '../../domain/workflows/save-implicit-tags.ts';
import { SaveLanguage } from '../../domain/workflows/save-language.ts';
import { SaveSettings } from '../../domain/workflows/save-settings.ts';
import { Sync } from '../../domain/workflows/sync.ts';
import { WriteScheduler } from '../../domain/workflows/write-scheduler.ts';
import { PalDataStore } from '../pal-data.ts';
import { palResolver } from '../routes.ts';

/** The connection entry the fake ConnectionStorePort hands out by default. */
export const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: '',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

export function mocks(overrides?: {
  username?: string | null;
  pal?: string | null;
  palByYear?: Record<number, string | null>;
  implicitTags?: Record<string, string>;
  colorTypes?: Record<string, string>;
  /** The `language` field of the fake config.json (absent = system). */
  appLanguage?: 'system' | 'fr' | 'en';
  lastSyncAt?: Date | null;
  /** The phone's language for the LocalePort fake (Translate maps fr→fr, anything else→en). Default 'fr'. */
  language?: string;
}) {
  // Use-case fakes: the components inject these, never an infrastructure class.
  const cloneRepo = {
    run: vi.fn().mockResolvedValue({ ok: true, branch: 'main' }),
    rootPathExists: vi.fn().mockResolvedValue(true),
  };
  const initUsername = {
    run: vi.fn().mockResolvedValue({ ok: true }),
    readUsername: vi.fn().mockResolvedValue(overrides?.username ?? null),
  };
  const sync = {
    sync: vi.fn().mockResolvedValue({ ok: true, result: 'up-to-date' }),
    pullRebase: vi.fn().mockResolvedValue({ ok: true, result: 'up-to-date' }),
    push: vi.fn().mockResolvedValue({ ok: true }),
  };
  const commitAndSync = {
    run: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }),
  };
  const moveItem = {
    move: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }),
  };
  const lastSync = {
    at: vi.fn().mockResolvedValue(overrides?.lastSyncAt ?? null),
  };
  const addItem = {
    run: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }),
  };
  const copyItem = {
    run: vi.fn().mockResolvedValue({ ok: true }),
  };
  const editItem = {
    lineOf: vi.fn().mockResolvedValue('Livre fini ((roman)) [auteur = X]'),
    run: vi.fn().mockResolvedValue({ ok: true }),
  };
  const saveImplicitTags = {
    run: vi.fn().mockResolvedValue({ ok: true }),
  };
  const saveColors = {
    run: vi.fn().mockResolvedValue({ ok: true }),
  };
  const saveLanguage = {
    run: vi.fn().mockResolvedValue({ ok: true }),
  };
  // The post-sync PAL refresh channel: data starts null (the resolved pal input is the initial value).
  const palData = {
    data: signal<PalData | null>(null),
    load: vi.fn().mockResolvedValue(undefined),
  };
  // Port fake behind the real LoadHome: PAL files come from readWorkFile(`<year>.md`),
  // implicitTags from readWorkFile('config.json').
  const git = {
    readWorkFile: vi.fn().mockImplementation((rel: string) => {
      if (rel === 'config.json') {
        return Promise.resolve(
          JSON.stringify({
            implicitTags: overrides?.implicitTags ?? {},
            ...(overrides?.colorTypes ? { colors: { type: overrides.colorTypes } } : {}),
            ...(overrides?.appLanguage ? { language: overrides.appLanguage } : {}),
          }),
        );
      }
      if (rel.endsWith('.md')) {
        if (overrides?.palByYear) {
          return Promise.resolve(overrides.palByYear[Number(rel.replace(/\.md$/, ''))] ?? null);
        }
        return Promise.resolve(overrides?.pal ?? null);
      }
      return Promise.resolve(null);
    }),
    // Commits touching a path prefix, for Introspect (the /debug view).
    logPath: vi.fn().mockResolvedValue([]),
    // Repo-relative file list, for LoadHome.years() (the /pal year picker).
    listWorkFiles: vi.fn().mockImplementation(() => {
      const md = overrides?.palByYear ? Object.keys(overrides.palByYear).map((y) => `${y}.md`) : overrides?.pal ? [`${new Date().getFullYear()}.md`] : [];
      return Promise.resolve([...md, 'config.json']);
    }),
  };
  const connection = {
    has: vi.fn().mockResolvedValue(false),
    save: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(INFO),
    getToken: vi.fn().mockResolvedValue(null),
    isDebug: vi.fn().mockResolvedValue(false),
    setDebug: vi.fn().mockResolvedValue(undefined),
  };
  const toast = { show: vi.fn() };
  const scheduler = {
    record: vi.fn(),
    flush: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }),
    // Debounce deadlines exposed for the /settings debug countdowns (signals, as in WriteScheduler).
    commitDueAt: signal<number | null>(null),
    pushDueAt: signal<number | null>(null),
  };
  const navigate = vi.fn();
  const providers = [
    { provide: CloneRepo, useValue: cloneRepo },
    { provide: InitUsername, useValue: initUsername },
    { provide: Sync, useValue: sync },
    { provide: CommitAndSync, useValue: commitAndSync },
    { provide: MoveItem, useValue: moveItem },
    { provide: LastSync, useValue: lastSync },
    { provide: AddItem, useValue: addItem },
    { provide: CopyItem, useValue: copyItem },
    { provide: EditItem, useValue: editItem },
    { provide: SaveImplicitTags, useValue: saveImplicitTags },
    { provide: SaveColors, useValue: saveColors },
    { provide: SaveLanguage, useValue: saveLanguage },
    { provide: PalDataStore, useValue: palData },
    { provide: ToastPort, useValue: toast },
    { provide: WriteScheduler, useValue: scheduler },
    // Real use cases over the fake ports: SaveSettings exercises the repoChanged decision,
    // LoadHome the PAL-year selection and parsing. Translate is real too (with the fr
    // catalog), so component tests keep asserting rendered French.
    Translate,
    ApplyStoredLocale,
    SaveSettings,
    LoadHome,
    LoadSearch,
    LoadStats,
    Introspect,
    { provide: GitPort, useValue: git },
    { provide: ConnectionStorePort, useValue: connection },
    { provide: ClockPort, useValue: { now: () => new Date() } },
    { provide: LocalePort, useValue: { deviceLanguage: () => overrides?.language ?? 'fr' } },
    { provide: AppInfoPort, useValue: { version: () => '1.2.3' } },
    { provide: Router, useValue: { navigate } },
  ];
  return {
    cloneRepo,
    initUsername,
    sync,
    commitAndSync,
    moveItem,
    lastSync,
    addItem,
    copyItem,
    editItem,
    saveImplicitTags,
    saveColors,
    saveLanguage,
    palData,
    toast,
    scheduler,
    git,
    connection,
    navigate,
    providers,
  };
}

/** Runs palResolver against the mocked providers, as the /home route's resolve would. */
export function resolvePal(providers: unknown[]): Promise<PalData> {
  return runInInjectionContext(Injector.create({ providers: providers as never }), () => palResolver({} as never, {} as never)) as Promise<PalData>;
}

/** Empty PAL data, for rendering HomeComponent without exercising the resolver. */
export const EMPTY_PAL: PalData = { year: '2026', read: [], abandoned: [], reading: [], toRead: [], implicitSource: null };

/** One PAL item, for building PalData by hand. */
export function palItem(status: 'READ' | 'ABANDONED' | 'READING' | 'TO_READ', title: string, line: number) {
  return { status, title, authors: [] as string[], extra: {}, origin: { file: '2026.md', line } };
}

/** Connection entry matching the prefilled repo fields, so "save" takes the username path. */
export function storedConnection(connection: ReturnType<typeof mocks>['connection']) {
  connection.get.mockResolvedValue(INFO as never);
  connection.getToken.mockResolvedValue('tok');
}
