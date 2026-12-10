import { Injector, runInInjectionContext, signal } from '@angular/core';
import { Router } from '@angular/router';
import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { Subject } from 'rxjs';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../domain/connection.ts';
import { greetingAt } from '../domain/greeting.ts';
import { AppInfoPort } from '../domain/ports/app-info.port.ts';
import { ClockPort } from '../domain/ports/clock.port.ts';
import { ConnectionStorePort } from '../domain/ports/connection-store.port.ts';
import { GitPort } from '../domain/ports/git.port.ts';
import { ToastPort } from '../domain/ports/toast.port.ts';
import { AddItem } from '../domain/workflows/add-item.ts';
import { CloneRepo } from '../domain/workflows/clone-repo.ts';
import { CommitAndSync } from '../domain/workflows/commit-and-sync.ts';
import { CopyItem } from '../domain/workflows/copy-item.ts';
import { EditItem } from '../domain/workflows/edit-item.ts';
import { InitUsername } from '../domain/workflows/init-username.ts';
import { Introspect } from '../domain/workflows/introspect.ts';
import { LastSync } from '../domain/workflows/last-sync.ts';
import { LoadHome, type PalData } from '../domain/workflows/load-home.ts';
import { MoveItem } from '../domain/workflows/move-item.ts';
import { SaveColors } from '../domain/workflows/save-colors.ts';
import { SaveImplicitTags } from '../domain/workflows/save-implicit-tags.ts';
import { SaveSettings } from '../domain/workflows/save-settings.ts';
import { Sync } from '../domain/workflows/sync.ts';
import { WriteScheduler } from '../domain/workflows/write-scheduler.ts';
import { DebugComponent } from './debug/debug.ts';
import { HomeComponent } from './home/home.ts';
import { InitComponent } from './init/init.ts';
import { NavigationBarComponent } from './navigation-bar/navigation-bar.ts';
import { PalDataStore } from './pal-data.ts';
import { PalYearComponent } from './pal-year/pal-year.ts';
import { initialRedirect, palResolver, palYearsResolver, routes, usernameResolver } from './routes.ts';
import { SettingsComponent } from './settings/settings.ts';
import { UsernameComponent } from './username/username.ts';

test('greeting follows the French 18:00 convention', () => {
  expect(greetingAt(new Date(2026, 5, 10, 9))).toBe('Bonjour');
  expect(greetingAt(new Date(2026, 5, 10, 17, 59))).toBe('Bonjour');
  expect(greetingAt(new Date(2026, 5, 10, 18))).toBe('Bonsoir');
  expect(greetingAt(new Date(2026, 5, 10, 23))).toBe('Bonsoir');
});

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: '',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

function mocks(overrides?: {
  username?: string | null;
  pal?: string | null;
  palByYear?: Record<number, string | null>;
  implicitTags?: Record<string, string>;
  colorTypes?: Record<string, string>;
  lastSyncAt?: Date | null;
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
    { provide: PalDataStore, useValue: palData },
    { provide: ToastPort, useValue: toast },
    { provide: WriteScheduler, useValue: scheduler },
    // Real use cases over the fake ports: SaveSettings exercises the repoChanged decision,
    // LoadHome the PAL-year selection and parsing.
    SaveSettings,
    LoadHome,
    Introspect,
    { provide: GitPort, useValue: git },
    { provide: ConnectionStorePort, useValue: connection },
    { provide: ClockPort, useValue: { now: () => new Date() } },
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
function resolvePal(providers: unknown[]): Promise<PalData> {
  return runInInjectionContext(Injector.create({ providers: providers as never }), () => palResolver({} as never, {} as never)) as Promise<PalData>;
}

/** Empty PAL data, for rendering HomeComponent without exercising the resolver. */
const EMPTY_PAL: PalData = { year: '2026', read: [], abandoned: [], reading: [], toRead: [], implicitSource: null };

test('init: http URL is rejected client-side, no clone', async () => {
  const { cloneRepo, providers } = mocks();
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'http://github.com/a/b');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  expect(cloneRepo.run).not.toHaveBeenCalled();
  expect(screen.getByText('HTTPS uniquement')).toBeTruthy();
});

test('init: valid form clones, saves the connection, goes to /init/username when uninitialized', async () => {
  const { cloneRepo, connection, navigate, providers } = mocks({ username: null });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/init/username']));
  expect(cloneRepo.run).toHaveBeenCalledWith({
    remoteUrl: 'https://github.com/a/b.git',
    repoUsername: 'camille-dev',
    token: 'tok',
  });
  expect(connection.save).toHaveBeenCalledWith(expect.objectContaining({ remoteUrl: 'https://github.com/a/b.git', branch: 'main', rootPath: '' }), 'tok');
});

test('init: initialized repo goes straight to /home', async () => {
  const { navigate, providers } = mocks({ username: 'Camille' });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/home']));
});

test('init: clone failure shows the mapped error and stays', async () => {
  const { cloneRepo, navigate, providers } = mocks();
  cloneRepo.run.mockResolvedValue({ ok: false, error: 'auth' });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText(/Authentification échouée/)).toBeTruthy());
  expect(navigate).not.toHaveBeenCalled();
});

test('init: internal error shows the underlying detail', async () => {
  const { cloneRepo, navigate, providers } = mocks();
  cloneRepo.run.mockResolvedValue({ ok: false, error: 'internal', detail: "Cannot read property 'valueOf' of undefined" });
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText(/Erreur interne : Cannot read property/)).toBeTruthy());
  expect(navigate).not.toHaveBeenCalled();
});

test('init: unknown root path opens the modal, create continues the flow', async () => {
  const { cloneRepo, navigate, providers } = mocks({ username: 'Camille' });
  cloneRepo.rootPathExists.mockResolvedValue(false);
  await render(InitComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git'), 'https://github.com/a/b.git');
  await user.type(screen.getByPlaceholderText('ex. camille-dev'), 'camille-dev');
  await user.type(screen.getByPlaceholderText('ghp_…'), 'tok');
  await user.type(screen.getByPlaceholderText('ex. inku-kami'), 'inku-kami');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText('Chemin introuvable')).toBeTruthy());
  await user.press(screen.getByRole('button', { name: 'Créer le chemin' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/home']));
});

test('init: fields carry autofill hints for password managers', async () => {
  const { providers } = mocks();
  await render(InitComponent, { providers });

  expect((screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git') as any).props.autoComplete).toBe('url');
  expect((screen.getByPlaceholderText('ex. camille-dev') as any).props.autoComplete).toBe('username');
  expect((screen.getByPlaceholderText('ghp_…') as any).props.autoComplete).toBe('password');
  // no dedicated hint: generic text field, eligible for custom-field autofill
  expect((screen.getByPlaceholderText('ex. inku-kami') as any).props.autoComplete).toBeUndefined();
  expect((screen.getByPlaceholderText('ex. inku-kami') as any).props.importantForAutofill).toBe('yes');
});

test('home: greets the username resolved on the route', async () => {
  const { providers } = mocks({ username: 'Camille' });
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: EMPTY_PAL } });

  await waitFor(() => expect(screen.getByText(/^(Bonjour|Bonsoir), Camille/)).toBeTruthy());
});

test('home: shows En cours and À lire sections from the current year PAL', async () => {
  const year = new Date().getFullYear();
  const pal = [
    `# ${year}`,
    '',
    '## READING',
    '',
    '- Le Halo des Ombres ((roman)) [auteur = Viviane De Clairval]',
    '',
    '## TO READ',
    '',
    '- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman] [language = english]',
    '- One Piece Tome 9 ((manga)) [auteur = Eiichiro Oda]',
    '',
  ].join('\n');
  const { git, providers } = mocks({ username: 'Camille', pal });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  await waitFor(() => expect(screen.getByText('En cours')).toBeTruthy());
  expect(git.readWorkFile).toHaveBeenCalledWith(`${year}.md`);
  expect(screen.getByText('Le Halo des Ombres')).toBeTruthy();
  expect(screen.getByText('À lire')).toBeTruthy();
  expect(screen.getByText('Sandman Tome 1')).toBeTruthy();
  expect(screen.getByText('One Piece Tome 9')).toBeTruthy();
  expect(screen.getByText('Viviane De Clairval, roman')).toBeTruthy();
});

test('home: the PAL year is the file whose frontmatter range covers today, not the calendar year', async () => {
  const now = new Date();
  const year = now.getFullYear();
  // A PAL year on the previous calendar year's file, whose frontmatter range covers today
  // (the calendar-year file itself returns null here).
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const start = day(new Date(now.getTime() - 30 * 864e5));
  const end = day(new Date(now.getTime() + 30 * 864e5));
  const pal = [`---`, `startOfYear: ${start}`, `endOfYear: ${end}`, `---`, '', `## READING`, '', '- Livre en cours ((roman))', ''].join('\n');
  const { git, providers } = mocks({ username: 'Camille', palByYear: { [year - 1]: pal } });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  await waitFor(() => expect(screen.getByText('Livre en cours')).toBeTruthy());
  expect(git.readWorkFile).toHaveBeenCalledWith(`${year - 1}.md`);
  expect(git.readWorkFile).toHaveBeenCalledWith(`${year}.md`);
  expect(git.readWorkFile).toHaveBeenCalledWith(`${year + 1}.md`);
});

test('home: divider between the two sections; source shown only when not the implicit one', async () => {
  const pal = [
    '## READING',
    '',
    '- Le livre en cours ((roman))',
    '',
    '## TO READ',
    '',
    '- Biblio implicite {Ma bibliothèque}',
    '- Kindle explicite {Kindle Scribe}',
    '',
  ].join('\n');
  const { providers } = mocks({ username: 'Camille', pal, implicitTags: { source: 'Ma bibliothèque' } });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  await waitFor(() => expect(screen.getByText('En cours')).toBeTruthy());
  expect(screen.getByTestId('pal-divider')).toBeTruthy();
  expect(screen.getByText('Kindle Scribe')).toBeTruthy();
  expect(screen.queryByText('Ma bibliothèque')).toBeNull();
});

test('home: each book row has a rounded left bar colored by its type (colors.type), transparent when none', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## READING', '', '- Le Halo des Ombres ((roman))', '', '## TO READ', '', '- Sandman Tome 1 ((comics))', ''].join('\n');
  const { providers } = mocks({ username: 'Camille', pal, colorTypes: { roman: '#e6194b' } });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  await waitFor(() => expect(screen.getByText('Le Halo des Ombres')).toBeTruthy());
  const bars = screen.getAllByTestId('item-bar') as any[];
  expect(bars).toHaveLength(2); // one per shown book (1 en cours + 1 à lire)
  expect(bars[0].props.backgroundColor).toBe('#e6194b'); // roman
  expect(bars[1].props.backgroundColor).toBe('transparent'); // comics: no color set
});

test('home: Voir plus at the end of À lire navigates to /pal', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## TO READ', '', '- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]', ''].join('\n');
  const { navigate, providers } = mocks({ username: 'Camille', pal });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Voir plus' }));
  expect(navigate).toHaveBeenCalledWith(['/pal']);
});

test('home: section headers show the item count and collapse on press', async () => {
  const year = new Date().getFullYear();
  const pal = [
    `# ${year}`,
    '',
    '## READING',
    '',
    '- Le Halo des Ombres ((roman)) [auteur = Viviane De Clairval]',
    '',
    '## TO READ',
    '',
    '- Sandman Tome 1 ((comics))',
    '- One Piece Tome 9 ((manga))',
    '',
  ].join('\n');
  const { providers } = mocks({ username: 'Camille', pal });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  // Headers with counts, open by default (▼, items visible).
  expect(screen.getByRole('button', { name: /En cours, 1/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /À lire, 2/ })).toBeTruthy();
  expect(screen.getByText('Le Halo des Ombres')).toBeTruthy();
  expect(screen.getAllByText('▼')).toHaveLength(2);

  // Collapsing "En cours" hides its items and flips the triangle to ◀.
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: /En cours, 1/ }));
  expect(screen.queryByText('Le Halo des Ombres')).toBeNull();
  expect(screen.getAllByText('◀')).toHaveLength(1);
  expect(screen.getByText('One Piece Tome 9')).toBeTruthy();
});

test('home: À lire shows only the first 10 items, the header counts them all', async () => {
  const year = new Date().getFullYear();
  const lines = Array.from({ length: 12 }, (_, i) => `- Livre ${String(i + 1).padStart(2, '0')}`);
  const pal = [`# ${year}`, '', '## TO READ', '', ...lines, ''].join('\n');
  const { providers } = mocks({ username: 'Camille', pal });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  expect(screen.getByRole('button', { name: /À lire, 12/ })).toBeTruthy();
  expect(screen.getByText('Livre 10')).toBeTruthy();
  expect(screen.queryByText('Livre 11')).toBeNull();
  expect(screen.queryByText('Livre 12')).toBeNull();
});

test('home: the ⋮ menu of an à lire item offers only "Déplacer vers En cours" and moves it', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## TO READ', '', '- Sandman Tome 1 ((comics)) [auteur = Neil Gaiman]', ''].join('\n');
  const { moveItem, providers } = mocks({ username: 'Camille', pal });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Actions pour Sandman Tome 1' }));
  expect(screen.getByRole('button', { name: 'Déplacer vers En cours' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Déplacer vers Finis' })).toBeNull();

  await user.press(screen.getByRole('button', { name: 'Déplacer vers En cours' }));
  expect(moveItem.move).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Sandman Tome 1', status: 'TO_READ', origin: { file: `${year}.md`, line: 5 } }),
    'READING',
  );
  // The menu closed after the move.
  expect(screen.queryByRole('button', { name: 'Déplacer vers En cours' })).toBeNull();
  expect(screen.queryByTestId('move-error')).toBeNull();
});

test('home: the item moves visually right away, while the commit+sync is still running', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## TO READ', '', '- Sandman Tome 1 ((comics))', ''].join('\n');
  const { moveItem, providers } = mocks({ username: 'Camille', pal });
  let resolveMove!: (v: unknown) => void;
  moveItem.move.mockReturnValue(new Promise((r) => (resolveMove = r)));
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Actions pour Sandman Tome 1' }));
  await user.press(screen.getByRole('button', { name: 'Déplacer vers En cours' }));
  // The push has not resolved yet, but the item is already under "En cours" and "À lire" is gone.
  await waitFor(() => expect(screen.getByRole('button', { name: 'En cours, 1 livres' })).toBeTruthy());
  expect(screen.queryByRole('button', { name: /À lire/ })).toBeNull();
  expect(moveItem.move).toHaveBeenCalledTimes(1);

  resolveMove({ ok: true, committed: true, result: 'up-to-date' });
  await waitFor(() => expect(screen.queryByTestId('move-error')).toBeNull());
});

test('home: the ⋮ menu of an en cours item offers "Finis" and "Abandonnés"', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## READING', '', '- Le Halo des Ombres ((roman))', ''].join('\n');
  const { moveItem, providers } = mocks({ username: 'Camille', pal });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Actions pour Le Halo des Ombres' }));
  expect(screen.getByRole('button', { name: 'Déplacer vers Finis' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Déplacer vers Abandonnés' })).toBeTruthy();

  await user.press(screen.getByRole('button', { name: 'Déplacer vers Abandonnés' }));
  expect(moveItem.move).toHaveBeenCalledWith(expect.objectContaining({ status: 'READING' }), 'ABANDONED');
});

test('home: a failed move shows the error line', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## TO READ', '', '- Sandman Tome 1 ((comics))', ''].join('\n');
  const { moveItem, providers } = mocks({ username: 'Camille', pal });
  moveItem.move.mockResolvedValue({ ok: false, error: 'io' });
  const palData = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palData } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Actions pour Sandman Tome 1' }));
  await user.press(screen.getByRole('button', { name: 'Déplacer vers En cours' }));
  await waitFor(() => expect(screen.getByTestId('move-error')).toBeTruthy());
});

/** One PAL item, for building PalData by hand. */
function palItem(status: 'READ' | 'ABANDONED' | 'READING' | 'TO_READ', title: string, line: number) {
  return { status, title, authors: [] as string[], extra: {}, origin: { file: '2026.md', line } };
}

test('/pal: all four sections with counts, finis/abandonnés collapsed by default, year and back button', async () => {
  const palData: PalData = {
    year: '2026',
    read: [palItem('READ', 'Livre fini', 1)],
    abandoned: [palItem('ABANDONED', 'Livre abandonné', 2), palItem('ABANDONED', 'Autre abandonné', 3)],
    reading: [palItem('READING', 'Livre en cours', 4)],
    toRead: [palItem('TO_READ', 'Livre à lire', 5)],
    implicitSource: null,
    startOfYear: '2026-03-01',
    endOfYear: '2027-02-28',
  };
  const { navigate, providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026, 2025] } });

  // Year bounds above the sections: frontmatter range as dd/MM/yyyy, left-aligned lines.
  expect(screen.getByText('Début : 01/03/2026')).toBeTruthy();
  expect(screen.getByText('Fin : 28/02/2027')).toBeTruthy();

  // Year (file name without .md) top-right as a picker, round back button labelled "Retour" top-left.
  expect(screen.getByRole('button', { name: 'Année : 2026' })).toBeTruthy();
  const back = screen.getByRole('button', { name: 'Retour' });

  // A horizontal divider between sections, plus one before the "Ajouter un livre" section.
  expect(screen.getAllByTestId('pal-section-divider')).toHaveLength(4);

  // Section headers with their counts; triangle ◀ when collapsed, ▼ when open.
  expect(screen.getByRole('button', { name: /Finis, 1/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Abandonnés, 2/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /En cours, 1/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /À lire, 1/ })).toBeTruthy();

  // Collapsed by default: finis and abandonnés hide their items; en cours and à lire show theirs.
  expect(screen.queryByText('Livre fini')).toBeNull();
  expect(screen.queryByText('Livre abandonné')).toBeNull();
  expect(screen.getByText('Livre en cours')).toBeTruthy();
  expect(screen.getByText('Livre à lire')).toBeTruthy();
  // Two collapsed sections (Finis, Abandonnés) → two ◀; two open ones → two ▼.
  expect(screen.getAllByText('◀')).toHaveLength(2);
  expect(screen.getAllByText('▼')).toHaveLength(2);

  // Toggling a collapsed section reveals its items.
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: /Finis, 1/ }));
  expect(screen.getByText('Livre fini')).toBeTruthy();

  // Back button goes to /home.
  await user.press(back);
  expect(navigate).toHaveBeenCalledWith(['/home']);
});

test('/pal: each book row has a left bar colored by its type (colors.type)', async () => {
  const palData: PalData = {
    year: '2026',
    read: [],
    abandoned: [],
    reading: [{ ...palItem('READING', 'Livre en cours', 4), type: 'roman' }],
    toRead: [palItem('TO_READ', 'Livre à lire', 5)],
    implicitSource: null,
    typeColors: { roman: '#00ff00' },
  };
  const { providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  await waitFor(() => expect(screen.getByText('Livre en cours')).toBeTruthy());
  const bars = screen.getAllByTestId('item-bar') as any[];
  expect(bars).toHaveLength(2);
  expect(bars[0].props.backgroundColor).toBe('#00ff00'); // roman
  expect(bars[1].props.backgroundColor).toBe('transparent'); // no type
});

test('/pal: without a frontmatter range, the year bounds default to 01/01/<year> and 31/12/<year>', async () => {
  const palData: PalData = {
    year: '2026',
    read: [],
    abandoned: [],
    reading: [palItem('READING', 'Livre en cours', 1)],
    toRead: [],
    implicitSource: null,
  };
  const { providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  expect(screen.getByText('Début : 01/01/2026')).toBeTruthy();
  expect(screen.getByText('Fin : 31/12/2026')).toBeTruthy();
});

test('/pal: item dates shown as "started -> ended"; a missing side is omitted, nothing when neither', async () => {
  const palData: PalData = {
    year: '2026',
    read: [{ ...palItem('READ', 'Livre fini', 1), started: '2026-01-05', ended: '2026-06-10' }],
    abandoned: [],
    reading: [
      { ...palItem('READING', 'Juste started', 2), started: '2026-03-01' },
      { ...palItem('READING', 'Juste ended', 3), ended: '2026-04-02' },
    ],
    toRead: [palItem('TO_READ', 'Sans date', 4)],
    implicitSource: null,
  };
  const { providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  // Finis is collapsed by default (en cours is non-empty): expand it to see its item.
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: /Finis, 1/ }));

  expect(screen.getByText('2026-01-05 -> 2026-06-10')).toBeTruthy(); // both dates
  expect(screen.getByText('2026-03-01 ->')).toBeTruthy(); // started only
  expect(screen.getByText('-> 2026-04-02')).toBeTruthy(); // ended only
  // The book without any date gets no date line: exactly the 3 lines above contain "->".
  expect(screen.queryAllByText(/->/)).toHaveLength(3);
});

test('/pal: the year picker lists the years that have a file and shows the chosen year', async () => {
  const year = new Date().getFullYear();
  const palByYear: Record<number, string> = {
    [year]: ['## TO READ', '', '- Livre année en cours'].join('\n'),
    [year - 1]: ['## READ', '', '- Vieux livre fini'].join('\n'),
  };
  const { git, providers } = mocks({ username: 'Camille', palByYear });
  const palData = await resolvePal(providers);
  const years = await runInInjectionContext(Injector.create({ providers: providers as never }), () => palYearsResolver({} as never, {} as never));
  expect(years).toEqual([year, year - 1]);
  expect(git.listWorkFiles).toHaveBeenCalled();

  await render(PalYearComponent, { providers, inputs: { pal: palData, years: years as number[] } });
  expect(screen.getByText('Livre année en cours')).toBeTruthy();

  // Open the dropdown: a blurred backdrop covers the full view, the menu on top of it.
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: `Année : ${year}` }));
  expect(screen.getByRole('button', { name: 'Fermer' })).toBeTruthy();
  expect(screen.getByRole('button', { name: `Année ${year - 1}` })).toBeTruthy();

  // Tapping the backdrop closes the menu without changing the year.
  await user.press(screen.getByRole('button', { name: 'Fermer' }));
  expect(screen.queryByRole('button', { name: `Année ${year - 1}` })).toBeNull();
  await user.press(screen.getByRole('button', { name: `Année : ${year}` }));

  // Pick the previous year: the view shows that year's PAL.
  await user.press(screen.getByRole('button', { name: `Année ${year - 1}` }));
  await waitFor(() => expect(screen.getByRole('button', { name: `Année : ${year - 1}` })).toBeTruthy());
  expect(screen.queryByText('Livre année en cours')).toBeNull();
  expect(git.readWorkFile).toHaveBeenCalledWith(`${year - 1}.md`);
  // 2025 has no READING/TO_READ items, so "Finis" starts OPEN by default.
  expect(screen.getByText('Vieux livre fini')).toBeTruthy();
});

test('/pal: when en cours and à lire are empty, finis and abandonnés start open', async () => {
  const palData: PalData = {
    year: '2025',
    read: [palItem('READ', 'Livre fini', 1), palItem('READ', 'Autre livre fini', 2)],
    abandoned: [palItem('ABANDONED', 'Livre abandonné', 3)],
    reading: [],
    toRead: [],
    implicitSource: null,
  };
  const { providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2025] } });

  // No active sections → both default-collapsed sections are open (▼, items visible).
  expect(screen.getAllByText('▼')).toHaveLength(2);
  expect(screen.queryByText('◀')).toBeNull();
  expect(screen.getByText('Livre fini')).toBeTruthy();
  expect(screen.getByText('Autre livre fini')).toBeTruthy();
  expect(screen.getByText('Livre abandonné')).toBeTruthy();
});

test('/pal: "Ajouter un livre" sends the typed line (no dash) to the à lire pile, bottom, and shows it optimistically', async () => {
  const palData: PalData = {
    year: '2026',
    read: [],
    abandoned: [],
    reading: [],
    toRead: [palItem('TO_READ', 'Livre à lire', 5)],
    implicitSource: null,
  };
  const { addItem, providers } = mocks({ username: 'Camille' });
  let resolveAdd!: (v: unknown) => void;
  addItem.run.mockReturnValue(new Promise((r) => (resolveAdd = r)));
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  const user = userEvent.setup();
  await user.type(screen.getByTestId('add-item-input'), 'Nouveau livre ((roman))');
  await user.press(screen.getByRole('button', { name: 'Ajouter en bas de la pile' }));
  expect(addItem.run).toHaveBeenCalledWith(2026, 'Nouveau livre ((roman))', 'bottom');
  // The sync has not resolved yet, but the new item is already listed under "À lire".
  await waitFor(() => expect(screen.getByText('Nouveau livre')).toBeTruthy());

  resolveAdd({ ok: true, committed: true, result: 'up-to-date' });
  await waitFor(() => expect(screen.queryByTestId('add-item-error')).toBeNull());
});

test('/pal: "Ajouter en haut de la pile" passes position top; a failed add shows the error line', async () => {
  const palData: PalData = {
    year: '2026',
    read: [],
    abandoned: [],
    reading: [],
    toRead: [palItem('TO_READ', 'Livre à lire', 5)],
    implicitSource: null,
  };
  const { addItem, providers } = mocks({ username: 'Camille' });
  addItem.run.mockResolvedValue({ ok: false, error: 'io' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  const user = userEvent.setup();
  await user.type(screen.getByTestId('add-item-input'), 'Nouveau livre ((roman))');
  await user.press(screen.getByRole('button', { name: 'Ajouter en haut de la pile' }));
  expect(addItem.run).toHaveBeenCalledWith(2026, 'Nouveau livre ((roman))', 'top');
  await waitFor(() => expect(screen.getByTestId('add-item-error')).toBeTruthy());
});

test('/pal: the ⋮ menu of a fini item (only one, so no position move) offers "Remettre à En cours/À lire", copy and "Modifier"', async () => {
  const palData: PalData = {
    year: '2026',
    read: [palItem('READ', 'Livre fini', 1)],
    abandoned: [],
    reading: [palItem('READING', 'Livre en cours', 4)],
    toRead: [palItem('TO_READ', 'Livre à lire', 5)],
    implicitSource: null,
  };
  const { moveItem, copyItem, providers } = mocks({ username: 'Camille' });
  let resolveMove!: (v: unknown) => void;
  moveItem.move.mockReturnValue(new Promise((r) => (resolveMove = r)));
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  // "Finis" is collapsed by default (en cours/à lire non-empty): open it, then the ⋮ of the item.
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: /Finis, 1/ }));
  await user.press(screen.getByRole('button', { name: 'Actions pour Livre fini' }));
  // Single item of its section: no position moves; READ is terminal: no "Déplacer vers" at all.
  expect(screen.queryByRole('button', { name: /^Déplacer vers/ })).toBeNull();
  expect(screen.getByRole('button', { name: 'Remettre à En cours' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remettre à À lire' })).toBeTruthy();
  // Last groups, after one separator each (reset group + copy group + edit group).
  expect(screen.getAllByTestId('menu-sep')).toHaveLength(2);
  const copy = screen.getByRole('button', { name: 'Copier dans le presse-papier' });
  await user.press(copy);
  expect(copyItem.run).toHaveBeenCalledWith(expect.objectContaining({ title: 'Livre fini', status: 'READ' }));
  expect(screen.queryByRole('button', { name: 'Copier dans le presse-papier' })).toBeNull();

  await user.press(screen.getByRole('button', { name: 'Actions pour Livre fini' }));
  await user.press(screen.getByRole('button', { name: 'Remettre à À lire' }));
  expect(moveItem.move).toHaveBeenCalledWith(expect.objectContaining({ title: 'Livre fini', status: 'READ' }), 'TO_READ', 'top');
  // Optimistic: while the sync is pending, the item is already listed under "À lire".
  await waitFor(() => expect(screen.getByRole('button', { name: /À lire, 2/ })).toBeTruthy());
  resolveMove({ ok: true, committed: true, result: 'up-to-date' });
  await waitFor(() => expect(screen.queryByTestId('move-error')).toBeNull());
});

test('/pal: "Modifier" opens a modal prefilled with the raw PAL line; "Enregistrer" saves the edit', async () => {
  const palData: PalData = {
    year: '2026',
    read: [palItem('READ', 'Livre fini', 1)],
    abandoned: [],
    reading: [palItem('READING', 'Livre en cours', 4)],
    toRead: [],
    implicitSource: null,
  };
  const { editItem, providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: /Finis, 1/ }));
  await user.press(screen.getByRole('button', { name: 'Actions pour Livre fini' }));
  await user.press(screen.getByRole('button', { name: 'Modifier' }));

  // The modal's field is prefilled with the item's raw PAL line (without the dash).
  const input = screen.getByTestId('edit-item-input') as any;
  await waitFor(() => expect(input.props.text).toBe('Livre fini ((roman)) [auteur = X]'));
  expect(editItem.lineOf).toHaveBeenCalledWith(expect.objectContaining({ title: 'Livre fini', status: 'READ' }));

  await user.clear(input);
  await user.type(input, 'Livre fini - Edition collector ((roman)) [auteur = X]');
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() =>
    expect(editItem.run).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Livre fini', status: 'READ' }),
      'Livre fini - Edition collector ((roman)) [auteur = X]',
    ),
  );
  // The modal closed after a successful save.
  await waitFor(() => expect(screen.queryByTestId('edit-item-input')).toBeNull());
});

test('/pal: the ⋮ menu orders position moves, a separator, then "Déplacer vers <état>"; haut hidden for the first item, bas for the last', async () => {
  const palData: PalData = {
    year: '2026',
    read: [],
    abandoned: [],
    reading: [palItem('READING', 'Premier', 3), palItem('READING', 'Second', 4)],
    toRead: [],
    implicitSource: null,
  };
  const { moveItem, providers } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });

  const user = userEvent.setup();
  // "Premier" is first of En cours: no "vers le haut", but "vers le bas" + the transitions, one separator between.
  await user.press(screen.getByRole('button', { name: 'Actions pour Premier' }));
  expect(screen.queryByRole('button', { name: 'Déplacer vers le haut' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Déplacer vers le bas' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Déplacer vers Finis' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Déplacer vers Abandonnés' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Remettre à En cours' })).toBeNull();
  // Four groups (position, transitions, copy, edit): three separators, none at the ends.
  expect(screen.getAllByTestId('menu-sep')).toHaveLength(3);
  expect(screen.getByRole('button', { name: 'Copier dans le presse-papier' })).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Fermer' }));

  // "Second" is last of En cours: no "vers le bas"; "vers le haut" moves it within its section.
  await user.press(screen.getByRole('button', { name: 'Actions pour Second' }));
  expect(screen.getByRole('button', { name: 'Déplacer vers le haut' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Déplacer vers le bas' })).toBeNull();
  await user.press(screen.getByRole('button', { name: 'Déplacer vers le haut' }));
  expect(moveItem.move).toHaveBeenCalledWith(expect.objectContaining({ title: 'Second', status: 'READING' }), 'READING', 'top');
});

test('usernameResolver: config username wins, connection repoUsername is the fallback, empty otherwise', async () => {
  const run = (providers: unknown[]) =>
    runInInjectionContext(Injector.create({ providers: providers as never }), () => usernameResolver({} as never, {} as never));

  const { initUsername, providers } = mocks({ username: 'Camille' });
  await expect(run(providers)).resolves.toBe('Camille');
  expect(initUsername.readUsername).toHaveBeenCalled();

  const fallback = mocks({ username: null });
  fallback.connection.get.mockResolvedValue({ repoUsername: 'camille-dev' } as never);
  await expect(run(fallback.providers)).resolves.toBe('camille-dev');

  const empty = mocks({ username: null });
  empty.connection.get.mockResolvedValue(null);
  await expect(run(empty.providers)).resolves.toBe('');
});

test('initialRedirect: with a connection, goes to /home at once (local PAL) and flushes in the background, refreshing the PAL store on success', async () => {
  const { scheduler, palData, connection, providers } = mocks();
  connection.has.mockResolvedValue(true);
  const router = { createUrlTree: (commands: unknown[]) => ({ commands }) };
  const all = [...providers.filter((p) => (p as { provide?: unknown }).provide !== Router), { provide: Router, useValue: router }];
  const tree = await runInInjectionContext(Injector.create({ providers: all as never }), () => initialRedirect({} as never, {} as never, {} as never));
  expect(tree).toEqual({ commands: ['/home'] });
  expect(scheduler.flush).toHaveBeenCalled(); // fired in parallel, not awaited before navigating
  await waitFor(() => expect(palData.load).toHaveBeenCalledTimes(1)); // remote data → display refresh
});

test('initialRedirect: a failed startup flush does not refresh the PAL store (local data stays)', async () => {
  const { scheduler, palData, connection, providers } = mocks();
  connection.has.mockResolvedValue(true);
  scheduler.flush.mockResolvedValue({ ok: false, error: 'network' });
  const router = { createUrlTree: (commands: unknown[]) => ({ commands }) };
  const all = [...providers.filter((p) => (p as { provide?: unknown }).provide !== Router), { provide: Router, useValue: router }];
  const tree = await runInInjectionContext(Injector.create({ providers: all as never }), () => initialRedirect({} as never, {} as never, {} as never));
  expect(tree).toEqual({ commands: ['/home'] });
  await new Promise((r) => setTimeout(r, 20));
  expect(palData.load).not.toHaveBeenCalled();
});

test('initialRedirect: without a connection, no sync, goes to /init', async () => {
  const { sync, providers } = mocks();
  const router = { createUrlTree: (commands: unknown[]) => ({ commands }) };
  const all = [...providers.filter((p) => (p as { provide?: unknown }).provide !== Router), { provide: Router, useValue: router }];
  const tree = await runInInjectionContext(Injector.create({ providers: all as never }), () => initialRedirect({} as never, {} as never, {} as never));
  expect(sync.sync).not.toHaveBeenCalled();
  expect(tree).toEqual({ commands: ['/init'] });
});

test('username: submits, writes config and goes to /home', async () => {
  const { initUsername, navigate, providers } = mocks();
  await render(UsernameComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('ex. Camille'), 'Camille');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(navigate).toHaveBeenCalledWith(['/home']));
  expect(initUsername.run).toHaveBeenCalledWith('Camille');
});

test('username: conflict is reported distinctly', async () => {
  const { initUsername, navigate, providers } = mocks();
  initUsername.run.mockResolvedValue({ ok: false, error: 'conflict' });
  await render(UsernameComponent, { providers });

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('ex. Camille'), 'Camille');
  await user.press(screen.getByRole('button', { name: 'Valider' }));

  await waitFor(() => expect(screen.getByText(/Conflit avec le dépôt distant/)).toBeTruthy());
  expect(navigate).not.toHaveBeenCalled();
});

test('routes: /home and /settings are top-level screens, /init is separate (bar hidden there by app.ts)', () => {
  expect(routes.some((r) => r.path === 'home' && r.component === HomeComponent)).toBe(true);
  expect(routes.some((r) => r.path === 'settings' && r.component === SettingsComponent)).toBe(true);
  expect(routes.some((r) => r.path === 'init')).toBe(true);
});

test('navigation-bar: renders one item per entry and navigates with replaceUrl on press', async () => {
  const navigateByUrl = vi.fn();
  const events = new Subject<unknown>();
  const router = { url: '/home', events, navigateByUrl };
  await render(NavigationBarComponent, {
    providers: [{ provide: Router, useValue: router }],
    inputs: {
      items: [
        { path: '/home', title: 'Home' },
        { path: '/settings', title: 'Réglages', glyph: '⚙' },
      ],
    },
  });

  expect(screen.getByText('Home')).toBeTruthy();
  expect(screen.getByText('Réglages')).toBeTruthy();

  const user = userEvent.setup();
  await user.press(screen.getByRole('tab', { name: 'Réglages' }));
  expect(navigateByUrl).toHaveBeenCalledWith('/settings', { replaceUrl: true });
});

/** Connection entry matching the prefilled repo fields, so "save" takes the username path. */
function storedConnection(connection: ReturnType<typeof mocks>['connection']) {
  connection.get.mockResolvedValue(INFO as never);
  connection.getToken.mockResolvedValue('tok');
}

test('settings: prefilled with the resolved username, save writes it via the initUsername use case', async () => {
  const { initUsername, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const input = screen.getByPlaceholderText('ex. Camille') as any;
  await waitFor(() => expect(input.props.text).toBe('Camille'));

  const user = userEvent.setup();
  await user.clear(input);
  await user.type(input, 'Kuroi');
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(initUsername.run).toHaveBeenCalledWith('Kuroi'));
  await waitFor(() => expect(screen.getByText('Enregistré.')).toBeTruthy());
});

test('settings: À propos de section at the end shows the app version from the manifest', async () => {
  const { connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  expect(screen.getByText('À propos de')).toBeTruthy();
  expect(screen.getByText('Version')).toBeTruthy();
  expect(screen.getByText('1.2.3')).toBeTruthy();
});

test('settings: empty username is rejected client-side, no save', async () => {
  const { initUsername, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const input = screen.getByPlaceholderText('ex. Camille') as any;
  await waitFor(() => expect(input.props.text).toBe('Camille'));

  const user = userEvent.setup();
  await user.clear(input);
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(screen.getByText('Nom requis')).toBeTruthy());
  expect(initUsername.run).not.toHaveBeenCalled();
});

test('settings: "Implicite tags" section (after Profil) — checkbox reveals the value field, saved via SaveImplicitTags on Enregistrer', async () => {
  const { saveImplicitTags, connection, providers } = mocks({ username: 'Camille', implicitTags: { source: 'librairie' } });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  // The section sits between "Profil" and "Dépôt", with a divider line between each section.
  expect(screen.getByText('Implicite tags')).toBeTruthy();
  expect(screen.getAllByTestId('settings-divider')).toHaveLength(4); // 5 sections → 4 dividers

  // The prefill is async (config.json read), so the revealed field is awaited, not assumed present.
  const sourceInput = (await screen.findByTestId('implicit-tag-input-source')) as any;
  await waitFor(() => expect(sourceInput.props.text).toBe('librairie'));
  expect(screen.queryByTestId('implicit-tag-input-language')).toBeNull();

  // Checking "language" reveals its value field.
  const user = userEvent.setup();
  await user.press(screen.getByRole('switch', { name: 'Définir une valeur implicite pour language' }));
  const langInput = screen.getByTestId('implicit-tag-input-language') as any;
  await user.type(langInput, 'english');

  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() =>
    expect(saveImplicitTags.run).toHaveBeenCalledWith({
      source: { enabled: true, value: 'librairie' },
      'bought-state': { enabled: false, value: '' },
      language: { enabled: true, value: 'english' },
    }),
  );
});

test('settings: "Couleurs" section has a "Type" and a "Source" group listing the md values (used → no trash); palette modal picks a color; saved via SaveColors', async () => {
  const pal = ['# 2026', '', '## TO READ', '', '- A ((roman)) {Kindle}', '- B ((manga)) [[neuf]] [language = english]', ''].join('\n');
  const { saveColors, connection, providers } = mocks({
    username: 'Camille',
    pal,
    colorTypes: { roman: '#e6194b' },
    implicitTags: { source: 'librairie', 'bought-state': 'occasion', language: 'français' },
  });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  // All four groups; values from the PAL files + implicit tags: Type → manga, roman;
  // Source → Kindle + "librairie"; État d'achat → neuf + "occasion"; Langue → english + "français".
  await waitFor(() => expect(screen.getByText('Type')).toBeTruthy());
  expect(screen.getByText('Source')).toBeTruthy();
  expect(screen.getByText("État d'achat")).toBeTruthy();
  expect(screen.getByText('Langue')).toBeTruthy();
  await waitFor(() => expect(screen.getByText('manga')).toBeTruthy());
  expect(screen.getByText('roman')).toBeTruthy();
  expect(screen.getByText('Kindle')).toBeTruthy();
  expect(screen.getByText('librairie')).toBeTruthy();
  expect(screen.getByText('neuf')).toBeTruthy();
  expect(screen.getByText('occasion')).toBeTruthy();
  expect(screen.getByText('english')).toBeTruthy();
  expect(screen.getByText('français')).toBeTruthy();
  // All used: plain text, no trash button anywhere.
  expect(screen.queryByRole('button', { name: /^Supprimer/ })).toBeNull();

  const user = userEvent.setup();
  // "Ajouter un type" adds an editable, deletable line (not used in any md).
  await user.press(screen.getByRole('button', { name: 'Ajouter un type' }));
  const newInput = screen.getByTestId('color-name-type-2') as any;
  await user.type(newInput, 'BD');
  expect(screen.getByRole('button', { name: 'Supprimer — Type BD' })).toBeTruthy();

  // The circle of "roman" opens the palette modal; pick green, Valider.
  await user.press(screen.getByRole('button', { name: 'Couleur — Type roman' }));
  await user.press(screen.getByRole('button', { name: 'Couleur #3cb44b' }));
  await user.press(screen.getByRole('button', { name: 'Valider' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Valider' })).toBeNull());

  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() =>
    expect(saveColors.run).toHaveBeenCalledWith({
      type: [
        { name: 'manga', color: null },
        { name: 'roman', color: '#3cb44b' },
        { name: 'BD', color: null },
      ],
      source: [
        { name: 'Kindle', color: null },
        { name: 'librairie', color: null },
      ],
      'bought-state': [
        { name: 'neuf', color: null },
        { name: 'occasion', color: null },
      ],
      language: [
        { name: 'english', color: null },
        { name: 'français', color: null },
      ],
    }),
  );
});

test('settings: Sync button flushes the scheduler (pending messages committed, then pull/push) and shows the result', async () => {
  const { scheduler, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Sync' }));

  await waitFor(() => expect(scheduler.flush).toHaveBeenCalled());
  await waitFor(() => expect(screen.getByText(/Synchronisé \(commit envoyé\)/)).toBeTruthy());
});

test('settings: a successful Sync reloads the PAL store, so the home shows the pulled changes without relaunching', async () => {
  const { scheduler, palData, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Sync' }));
  await waitFor(() => expect(scheduler.flush).toHaveBeenCalled());
  await waitFor(() => expect(palData.load).toHaveBeenCalledTimes(1));
});

test('home: when the PAL store is reloaded (post-sync), the shown sections refresh without re-navigation', async () => {
  const year = new Date().getFullYear();
  const pal = [`# ${year}`, '', '## READING', '', '- Avant sync ((roman))', ''].join('\n');
  const { palData, providers } = mocks({ username: 'Camille', pal });
  const palDataResolved = await resolvePal(providers);
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: palDataResolved } });
  await waitFor(() => expect(screen.getByText('Avant sync')).toBeTruthy());

  // A sync pulled a new PAL: the store gets it and the home shows it at once.
  palData.data.set({
    year: `${year}`,
    read: [],
    abandoned: [],
    reading: [palItem('READING', 'Après sync', 3)],
    toRead: [],
    implicitSource: null,
  });
  await waitFor(() => expect(screen.getByText('Après sync')).toBeTruthy());
  expect(screen.queryByText('Avant sync')).toBeNull();
});

test('settings: under the Sync button, "Dernier sync : yyyy-MM-dd HH:mm" from HEAD, refreshed after a sync', async () => {
  // Local time 2026-06-10 14:05 → the displayed string is exactly that.
  const { lastSync, connection, providers } = mocks({ lastSyncAt: new Date(2026, 5, 10, 14, 5) });
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  await waitFor(() => expect(screen.getByText('Dernier sync : 2026-06-10 14:05')).toBeTruthy());
  expect(lastSync.at).toHaveBeenCalledTimes(1);

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Sync' }));
  await waitFor(() => expect(lastSync.at).toHaveBeenCalledTimes(2));
});

test('settings: no "Dernier sync" line when the repo has no commit yet', async () => {
  const { connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  await waitFor(() => expect(screen.getByRole('button', { name: 'Sync' })).toBeTruthy());
  expect(screen.queryByTestId('last-sync')).toBeNull();
});

test('settings: 6 taps on the version toggle debug mode (secure store + native toast) and show the Debug section; 6 more taps hide it', async () => {
  const { connection, navigate, toast, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });
  await waitFor(() => expect(screen.getByText('1.2.3')).toBeTruthy());
  expect(screen.queryByTestId('debug-section')).toBeNull();

  const user = userEvent.setup();
  const version = screen.getByRole('button', { name: "Version de l'application" });
  for (let i = 0; i < 5; i++) await user.press(version);
  expect(screen.queryByTestId('debug-section')).toBeNull(); // 5 taps: not yet
  await user.press(version); // 6th tap: debug ON
  await waitFor(() => expect(screen.getByTestId('debug-section')).toBeTruthy());
  expect(connection.setDebug).toHaveBeenCalledWith(true);
  expect(toast.show).toHaveBeenCalledWith('Mode développeur activé');

  await user.press(screen.getByRole('button', { name: 'Introspecter' }));
  expect(navigate).toHaveBeenCalledWith(['/debug']);

  for (let i = 0; i < 6; i++) await user.press(version); // 6 more taps: debug OFF
  await waitFor(() => expect(screen.queryByTestId('debug-section')).toBeNull());
  expect(connection.setDebug).toHaveBeenCalledWith(false);
  expect(toast.show).toHaveBeenCalledWith('Mode développeur désactivé');
});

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

test('settings: changed repo info reloads the repo (clone + save), no initUsername', async () => {
  const { cloneRepo, initUsername, connection, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });

  const urlInput = screen.getByPlaceholderText('https://github.com/…/mon-second-brain.git') as any;
  await waitFor(() => expect(urlInput.props.text).toBe('https://github.com/a/b.git'));

  const user = userEvent.setup();
  await user.clear(urlInput);
  await user.type(urlInput, 'https://github.com/a/autre.git');
  await user.press(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() =>
    expect(cloneRepo.run).toHaveBeenCalledWith({
      remoteUrl: 'https://github.com/a/autre.git',
      repoUsername: 'camille-dev',
      token: 'tok',
    }),
  );
  await waitFor(() => expect(connection.save).toHaveBeenCalled());
  expect(initUsername.run).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByText('Enregistré.')).toBeTruthy());
});
