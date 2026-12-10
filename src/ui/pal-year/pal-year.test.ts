import { Injector, runInInjectionContext } from '@angular/core';
import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { expect, test } from 'vitest';
import type { PalData } from '../../domain/workflows/load-home.ts';
import { palYearsResolver } from '../routes.ts';
import { mocks, palItem, resolvePal } from '../testing/app-test-setup.ts';
import { PalYearComponent } from './pal-year.ts';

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
