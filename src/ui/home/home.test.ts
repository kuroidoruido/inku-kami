import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { expect, test } from 'vitest';
import { greetingAt } from '../../domain/greeting.ts';
import { EMPTY_PAL, mocks, palItem, resolvePal } from '../testing/app-test-setup.ts';
import { HomeComponent } from './home.ts';

test('greeting returns message keys (the domain manages only keys; the UI translates)', () => {
  expect(greetingAt(new Date(2026, 5, 10, 9))).toBe('greeting.morning');
  expect(greetingAt(new Date(2026, 5, 10, 17, 59))).toBe('greeting.morning');
  expect(greetingAt(new Date(2026, 5, 10, 18))).toBe('greeting.evening');
  expect(greetingAt(new Date(2026, 5, 10, 23))).toBe('greeting.evening');
});

test('home: greets the username resolved on the route', async () => {
  const { providers } = mocks({ username: 'Camille' });
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: EMPTY_PAL } });

  await waitFor(() => expect(screen.getByText(/^(Bonjour|Bonsoir), Camille/)).toBeTruthy());
});

test('home: phone in English renders the app in English', async () => {
  const { providers } = mocks({ username: 'Camille', language: 'en' });
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: EMPTY_PAL } });

  await waitFor(() => expect(screen.getByText(/^(Hello|Good evening), Camille!/)).toBeTruthy());
  expect(screen.getByRole('button', { name: 'search for a book' })).toBeTruthy();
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

test('home: the round 🔍 button after the greeting navigates to /search', async () => {
  const { navigate, providers } = mocks({ username: 'Camille' });
  await render(HomeComponent, { providers, inputs: { username: 'Camille', pal: EMPTY_PAL } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'rechercher un livre' }));
  expect(navigate).toHaveBeenCalledWith(['/search']);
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
    'bottom',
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
  expect(moveItem.move).toHaveBeenCalledWith(expect.objectContaining({ status: 'READING' }), 'ABANDONED', 'bottom');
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
