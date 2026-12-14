import { Injector, runInInjectionContext } from '@angular/core';
import { gestureOf, render, screen, userEvent, waitFor } from '@ng-native/testing';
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

/** gestureOf types the gesture callbacks with `never` params; retype them for the synthetic pan events. */
function panOf(el: unknown) {
  return gestureOf(el as never, 'Pan') as unknown as {
    callbacks: {
      onStart?: (e: Record<string, never>) => void;
      onUpdate?: (e: { translationY: number; absoluteY: number }) => void;
      onEnd?: (e: { translationY: number; absoluteY: number }) => void;
    };
  };
}

/** Feed the /pal drag geometry by hand: the content offset, the section rect (content-y), the row rects (LOCAL to their section block — `(layout)` is relative to the direct parent). */
function dragGeometry(comp: any, rows: { item: any; y: number }[], sectionTop = 200, sectionBottom = 492) {
  comp.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 0 } } });
  comp.onSectionLayout('TO_READ', { nativeEvent: { layout: { x: 0, y: sectionTop, width: 400, height: sectionBottom - sectionTop } } });
  for (const r of rows) comp.onRowLayout('TO_READ', r.item, { nativeEvent: { layout: { x: 0, y: r.y, width: 400, height: 64 } } });
}

test('/pal: long-press drag drops a book at the hovered index within its section', async () => {
  const toRead = [palItem('TO_READ', 'A', 5), palItem('TO_READ', 'B', 6), palItem('TO_READ', 'C', 7)];
  const palData: PalData = { year: '2026', read: [], abandoned: [], reading: [], toRead, implicitSource: null };
  const { moveItem, providers } = mocks({ username: 'Camille' });
  const { fixture } = await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });
  // Section at content-y 200; row tops LOCAL 48/112/176 -> content 248/312/376.
  dragGeometry(fixture.componentInstance, [
    { item: toRead[0], y: 48 },
    { item: toRead[1], y: 112 },
    { item: toRead[2], y: 176 },
  ]);
  const rows = screen.getAllByTestId('pal-row');
  const pan = panOf(rows[0]);
  pan.callbacks.onStart?.({});
  // Drag A (content-y 248) by +92 -> finger content-y 340 -> raw index 2 (before C); same section and
  // A above the finger -> move index 1 (between B and C, counted without A). The insert line shows at raw index 2.
  pan.callbacks.onUpdate?.({ translationY: 92, absoluteY: 500 });
  await waitFor(() => expect(screen.getAllByTestId('insert-line')).toHaveLength(1));
  pan.callbacks.onEnd?.({ translationY: 92, absoluteY: 500 });
  await waitFor(() => expect(moveItem.move).toHaveBeenCalledWith(toRead[0], 'TO_READ', 1));
  await waitFor(() => expect(screen.queryByTestId('insert-line')).toBeNull());
});

test('/pal: drop into another expanded section moves the book there at the hovered index', async () => {
  const toRead = [palItem('TO_READ', 'A', 5)];
  const reading = [palItem('READING', 'C', 3)];
  const palData: PalData = { year: '2026', read: [], abandoned: [], reading, toRead, implicitSource: null };
  const { moveItem, providers } = mocks({ username: 'Camille' });
  const { fixture } = await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });
  const comp = fixture.componentInstance as any;
  comp.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 0 } } });
  // READING section expanded at content-y [100, 200), its row LOCAL y 48 -> content 148.
  comp.onSectionLayout('READING', { nativeEvent: { layout: { x: 0, y: 100, width: 400, height: 100 } } });
  comp.onRowLayout('READING', reading[0], { nativeEvent: { layout: { x: 0, y: 48, width: 400, height: 64 } } });
  // TO READ section expanded below it, its row LOCAL y 48 -> content 248.
  comp.onSectionLayout('TO_READ', { nativeEvent: { layout: { x: 0, y: 200, width: 400, height: 100 } } });
  comp.onRowLayout('TO_READ', toRead[0], { nativeEvent: { layout: { x: 0, y: 48, width: 400, height: 64 } } });
  const rows = screen.getAllByTestId('pal-row');
  const pan = panOf(rows[1]);
  pan.callbacks.onStart?.({});
  // Drag A (content-y 248) by -128 -> finger content-y 120, over the READING header -> index 0 of READING.
  pan.callbacks.onUpdate?.({ translationY: -128, absoluteY: 220 });
  pan.callbacks.onEnd?.({ translationY: -128, absoluteY: 220 });
  await waitFor(() => expect(moveItem.move).toHaveBeenCalledWith(toRead[0], 'READING', 0));
});

test('/pal: drop over a collapsed section snaps back — no move, no commit', async () => {
  const toRead = [palItem('TO_READ', 'A', 5)];
  const read = [palItem('READ', 'F', 1)];
  const palData: PalData = { year: '2026', read, abandoned: [], reading: [], toRead, implicitSource: null };
  const { moveItem, providers } = mocks({ username: 'Camille' });
  const { fixture } = await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026] } });
  const comp = fixture.componentInstance as any;
  comp.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 0 } } });
  // READ is collapsed by default here (toRead is non-empty), so a drop over it must snap back.
  comp.onSectionLayout('READ', { nativeEvent: { layout: { x: 0, y: 100, width: 400, height: 64 } } });
  comp.onSectionLayout('TO_READ', { nativeEvent: { layout: { x: 0, y: 164, width: 400, height: 100 } } });
  comp.onRowLayout('TO_READ', toRead[0], { nativeEvent: { layout: { x: 0, y: 48, width: 400, height: 64 } } });
  const rows = screen.getAllByTestId('pal-row');
  const pan = panOf(rows[0]);
  pan.callbacks.onStart?.({});
  // Drag A (content-y 164+48=212) by -112 -> finger content-y 100, inside READ [100,164) but collapsed -> snap back.
  pan.callbacks.onUpdate?.({ translationY: -112, absoluteY: 200 });
  pan.callbacks.onEnd?.({ translationY: -112, absoluteY: 200 });
  await new Promise((r) => setTimeout(r, 50));
  expect(moveItem.move).not.toHaveBeenCalled();
});

test('/pal: follows the shared store after a write elsewhere when the shown year is the current one (no clobber of another picked year)', async () => {
  const palData: PalData = {
    year: '2026',
    read: [],
    abandoned: [],
    reading: [],
    toRead: [palItem('TO_READ', 'Livre à lire', 5)],
    implicitSource: null,
  };
  const { providers, palData: store } = mocks({ username: 'Camille' });
  await render(PalYearComponent, { providers, inputs: { pal: palData, years: [2026, 2025] } });
  await waitFor(() => expect(screen.getByText('Livre à lire')).toBeTruthy());

  // A write on /home notified the RefreshPort → PalDataStore reloaded: the book moved to the top of à lire.
  store.data.set({ ...palData, toRead: [palItem('TO_READ', 'Nouveau en haut', 5), palItem('TO_READ', 'Livre à lire', 6)] });
  await waitFor(() => expect(screen.getByText('Nouveau en haut')).toBeTruthy());

  // Picking another year: a store reload (which always carries the CURRENT year) must not clobber it.
  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Année : 2026' }));
  await user.press(screen.getByRole('button', { name: 'Année 2025' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Année : 2025' })).toBeTruthy());
  store.data.set({ ...palData, toRead: [palItem('TO_READ', 'Autre 2026', 1)] });
  await waitFor(() => expect(screen.queryByText('Autre 2026')).toBeNull());
});
