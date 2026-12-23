import { Injector, runInInjectionContext } from '@angular/core';
import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { expect, test } from 'vitest';
import type { PalItem } from '../../domain/pal.ts';
import { searchItemsResolver } from '../routes.ts';
import { mocks } from '../testing/app-test-setup.ts';
import { SearchComponent } from './search.ts';

// The user's example library, spread over two year files.
const PAL_2025 = ['## TO READ', '', '- Ikigami Tome 1 ((manga))', ''].join('\n');
const PAL_2027 = ['## READ', '', '- Tom Sawyer ((biographie)) [[occasion]] [auteur = Marc Aurèle] [auteur = Stendhal] [ended = 2022-12-21]', ''].join('\n');

async function setup(language?: string) {
  const m = mocks({ palByYear: { 2025: PAL_2025, 2027: PAL_2027 }, ...(language ? { language } : {}) });
  const items = (await runInInjectionContext(Injector.create({ providers: m.providers as never }), () =>
    searchItemsResolver({} as never, {} as never),
  )) as readonly PalItem[];
  await render(SearchComponent, { providers: m.providers, inputs: { items } });
  return m;
}

test('search: phone in English renders English (empty message, count plurals)', async () => {
  await setup('en');
  expect(screen.getByText('No book to show')).toBeTruthy();
  const user = userEvent.setup();
  await user.type(screen.getByTestId('search-field'), 'a'); // matches both titles ("a" in Ikigami and Tom)
  await waitFor(() => expect(screen.getByText('2 books found')).toBeTruthy());
  await user.type(screen.getByTestId('search-field'), 'z'); // "az" matches nothing → plural with 0
  await waitFor(() => expect(screen.getByText('0 books found')).toBeTruthy());
});

test('search: empty query shows the hints and the centered "Aucun livre à afficher", no rows', async () => {
  await setup();
  expect(screen.getByTestId('search-empty')).toBeTruthy();
  expect(screen.getByText('Aucun livre à afficher')).toBeTruthy();
  expect(screen.getByText(/titre contenant/)).toBeTruthy();
  expect(screen.queryByTestId('search-count')).toBeNull();
  expect(screen.queryByTestId('item-bar')).toBeNull();
});

test('search: typing runs the search over ALL years — tag query, count line, rows without actions, bold tag', async () => {
  await setup();
  const user = userEvent.setup();
  await user.type(screen.getByTestId('search-field'), '((manga))');

  await waitFor(() => expect(screen.getByText('1 livre trouvé')).toBeTruthy());
  expect(screen.queryByTestId('search-empty')).toBeNull();
  expect(screen.getByText('Ikigami Tome 1', { exact: false })).toBeTruthy();
  // No ⋮ actions button on the search rows.
  expect(screen.queryByRole('button', { name: /Actions pour/ })).toBeNull();
  // The matched tag value "manga" is bold in the meta line.
  const metaMatch = screen.getByTestId('meta-match') as unknown as { props: { fontWeight?: number } };
  expect(metaMatch.props.fontWeight).toBe(700);
});

test('search: [book-type = manga] gives the same result as ((manga))', async () => {
  await setup();
  const user = userEvent.setup();
  await user.type(screen.getByTestId('search-field'), '[book-type = manga]');
  await waitFor(() => expect(screen.getByText('1 livre trouvé')).toBeTruthy());
  expect(screen.getByText('Ikigami Tome 1', { exact: false })).toBeTruthy();
});

test('search: a tag query shows the matched tag in bold on the meta line, and the dates line like /pal', async () => {
  await setup();
  const user = userEvent.setup();
  await user.type(screen.getByTestId('search-field'), '[[occasion]]');

  // Only Tom Sawyer is occasion → 1 result; its second line shows the bare value "occasion"
  // in bold (no tag markers), and the dates line shows the ended date ("-> 2022-12-21").
  await waitFor(() => expect(screen.getByText('1 livre trouvé')).toBeTruthy());
  const metaMatch = screen.getByTestId('meta-match') as unknown as { props: { fontWeight?: number } };
  expect(metaMatch.props.fontWeight).toBe(700);
  expect(screen.queryByText(/\[\[occasion\]\]/)).toBeNull();
  expect(screen.getByText('-> 2022-12-21')).toBeTruthy();
});

test('search: title query bolds the matched part of the title, plural count line', async () => {
  await setup();
  const user = userEvent.setup();
  await user.type(screen.getByTestId('search-field'), 'saw');

  await waitFor(() => expect(screen.getByText('1 livre trouvé')).toBeTruthy());
  const titleMatch = screen.getByTestId('title-match') as unknown as { props: { fontWeight?: number } };
  expect(titleMatch.props.fontWeight).toBe(700);
  // "m" matches both titles (Tome / Tom) → plural.
  await user.clear(screen.getByTestId('search-field'));
  await user.type(screen.getByTestId('search-field'), 'm');
  await waitFor(() => expect(screen.getByText('2 livres trouvés')).toBeTruthy());
});
