import { Injector, runInInjectionContext } from '@angular/core';
import { Router } from '@angular/router';
import { render, screen, userEvent, waitFor, within } from '@ng-native/testing';
import { Subject } from 'rxjs';
import { expect, test } from 'vitest';
import type { StatsData } from '../../domain/workflows/load-stats.ts';
import { NavigationBarComponent } from '../navigation-bar/navigation-bar.ts';
import { statsResolver } from '../routes.ts';
import { registerSvgViews } from '../svg.ts';
import { mocks } from '../testing/app-test-setup.ts';
import { StatsComponent } from './stats.ts';

registerSvgViews();

// 2025: 3 READ (2 roman, 1 BD) + 1 ABANDONED (manga) + 1 TO READ (out of scope).
const PAL_2025 = [
  '---',
  'startOfYear: 2025-03-01',
  'endOfYear: 2025-12-31',
  '---',
  '',
  '## READ',
  '',
  '- Livre A ((roman))',
  '- Livre B ((roman))',
  '- Livre D ((BD))',
  '',
  '## ABANDONED',
  '',
  '- Livre E ((manga))',
  '',
  '## TO READ',
  '',
  '- Livre C ((manga))',
  '',
].join('\n');

// 2027: 1 terminated book (READ manga) + 1 READING (out of scope).
const PAL_2027 = ['---', 'endOfYear: 2028-02-28', '---', '', '## READ', '', '- Livre E ((manga))', '', '## READING', '', '- Livre F ((BD))', ''].join('\n');

/** Renders /stats with two year files (2025, 2027) over the shared mocks. */
async function setup() {
  const m = mocks({ palByYear: { 2025: PAL_2025, 2027: PAL_2027 }, colorTypes: { roman: '#e6194b' } });
  const years = [2027, 2025];
  const stats = (await runInInjectionContext(Injector.create({ providers: m.providers as never }), () => statsResolver({} as never, {} as never))) as StatsData;
  return { providers: m.providers, years, stats, palData: m.palData, git: m.git };
}

test('stats: navbar order is Home, Stats, Réglages', async () => {
  const events = new Subject<unknown>();
  const router = { url: '/home', events, navigateByUrl: () => Promise.resolve(true) };
  await render(NavigationBarComponent, {
    providers: [{ provide: Router, useValue: router }],
    inputs: {
      items: [
        { path: '/home', title: 'Home' },
        { path: '/stats', title: 'Stats', glyph: '◔', glyphSize: 28 },
        { path: '/settings', title: 'Réglages', glyph: '⚙' },
      ],
    },
  });
  const tabs = screen.getAllByRole('tab') as unknown as { props: { accessibilityLabel: string } }[];
  expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(['Home', 'Stats', 'Réglages']);
});

test('stats: the ◔ glyph renders larger than the default so it matches the ⚙ visual size', async () => {
  const events = new Subject<unknown>();
  const router = { url: '/stats', events, navigateByUrl: () => Promise.resolve(true) };
  await render(NavigationBarComponent, {
    providers: [{ provide: Router, useValue: router }],
    inputs: {
      items: [
        { path: '/stats', title: 'Stats', glyph: '◔', glyphSize: 28 },
        { path: '/settings', title: 'Réglages', glyph: '⚙' },
      ],
    },
  });
  const statsGlyph = screen.getByText('◔') as unknown as { props: { fontSize?: number } };
  const settingsGlyph = screen.getByText('⚙') as unknown as { props: { fontSize?: number } };
  expect(statsGlyph.props.fontSize).toBe(28);
  expect(settingsGlyph.props.fontSize).toBe(22); // default .glyph size
});

test('navbar: glyphs of different font sizes render side by side in the same bar (aligned via the fixed .glyph line-height)', async () => {
  const events = new Subject<unknown>();
  const router = { url: '/home', events, navigateByUrl: () => Promise.resolve(true) };
  await render(NavigationBarComponent, {
    providers: [{ provide: Router, useValue: router }],
    inputs: {
      items: [
        { path: '/home', title: 'Home' },
        { path: '/stats', title: 'Stats', glyph: '◔', glyphSize: 28 },
        { path: '/settings', title: 'Réglages', glyph: '⚙' },
      ],
    },
  });
  // Both glyphs present in one bar; the ◔ at 28px and ⚙ at the 22px default share the fixed 28px line-height box.
  expect(screen.getByText('◔')).toBeTruthy();
  expect(screen.getByText('⚙')).toBeTruthy();
  expect(screen.getAllByRole('tab')).toHaveLength(3);
});

test('stats: shows the picker, the bounds line, the donut and the legend of the resolved year', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  // Picker shows the most recent year; bounds from its frontmatter as dd/MM/yyyy.
  await waitFor(() => expect(screen.getByText('2027 ▼')).toBeTruthy());
  expect(screen.getByText('Début : 01/01/2027')).toBeTruthy();
  expect(screen.getByText('Fin : 28/02/2028')).toBeTruthy();

  // Chart sections + legend: one line per terminated type with (pct% / count livres); the READING BD is excluded.
  expect(screen.getAllByTestId('stats-divider').length).toBeGreaterThanOrEqual(1);
  expect(screen.getAllByTestId('donut')).toHaveLength(4); // type, source, bought-state, language
  expect(screen.getByTestId('legend-manga')).toBeTruthy();
  expect(screen.getByText('manga (100% / 1 livre)')).toBeTruthy();
  expect(screen.queryByTestId('legend-BD')).toBeNull();
});

test("stats: each chart section has its title (Type, Source, État d'achat, Langue); the counts section has none", async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  await waitFor(() => expect(screen.getByTestId('stats-type-section')).toBeTruthy());
  // Titles on the chart sections, in order.
  expect(screen.getByTestId('stats-type-section')).toBeTruthy();
  expect(screen.getByTestId('stats-source-section')).toBeTruthy();
  expect(screen.getByTestId('stats-bought-state-section')).toBeTruthy();
  expect(screen.getByTestId('stats-language-section')).toBeTruthy();
  expect(screen.getByText('Type')).toBeTruthy();
  expect(screen.getByText('Source')).toBeTruthy();
  expect(screen.getByText("État d'achat")).toBeTruthy();
  expect(screen.getByText('Langue')).toBeTruthy();
  // The counts section has no title of its own.
  const counts = screen.getByTestId('stats-counts-section');
  expect(within(counts).queryByText('Type')).toBeNull();
  // Books of the fixture have no source/state/language tags and no implicitTags → one grey "(sans …)" legend per group.
  expect(screen.getByText('(sans source) (100% / 1 livre)')).toBeTruthy();
  expect(screen.getByText("(sans état d'achat) (100% / 1 livre)")).toBeTruthy();
  expect(screen.getByText('(sans langue) (100% / 1 livre)')).toBeTruthy();
});

test('stats: the picker offers "Toutes"; choosing it aggregates all years with min/max bounds', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Année : 2027' }));
  await user.press(screen.getByRole('button', { name: 'Toutes' }));

  await waitFor(() => expect(screen.getByText('Toutes ▼')).toBeTruthy());
  // min startOfYear across files (2025-03-01), max endOfYear (2028-02-28).
  expect(screen.getByText('Début : 01/03/2025')).toBeTruthy();
  expect(screen.getByText('Fin : 28/02/2028')).toBeTruthy();
  // Aggregated terminated counts: roman 2/5 (40%), BD 1/5 (20%), manga 2/5 (40%).
  expect(screen.getByText('roman (40% / 2 livres)')).toBeTruthy();
  expect(screen.getByText('BD (20% / 1 livre)')).toBeTruthy();
  expect(screen.getByText('manga (40% / 2 livres)')).toBeTruthy();
});

test('stats: choosing another year reloads its stats and bounds', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Année : 2027' }));
  await user.press(screen.getByRole('button', { name: 'Année 2025' }));

  await waitFor(() => expect(screen.getByText('2025 ▼')).toBeTruthy());
  expect(screen.getByText('Début : 01/03/2025')).toBeTruthy();
  expect(screen.getByText('Fin : 31/12/2025')).toBeTruthy();
  expect(screen.getByText('roman (50% / 2 livres)')).toBeTruthy();
  expect(screen.getByText('BD (25% / 1 livre)')).toBeTruthy();
  expect(screen.getByText('manga (25% / 1 livre)')).toBeTruthy(); // the ABANDONED manga; the TO READ one stays out
});

test('stats: first section shows the finished/abandoned counts split by a vertical bar, finished bold', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  // Resolved scope is 2027: 1 READ (manga), 0 ABANDONED.
  expect(screen.getByTestId('stats-counts-section')).toBeTruthy();
  expect(screen.getByTestId('count-bar')).toBeTruthy();
  const section = within(screen.getByTestId('stats-counts-section'));
  expect(section.getByText('livres finis')).toBeTruthy();
  expect(section.getByText('livres abandonnés')).toBeTruthy();
  expect(section.getByText('1')).toBeTruthy(); // the finished count of 2027
  expect(section.getByText('0')).toBeTruthy(); // the abandoned count of 2027
  // Bold finished count, normal abandoned count.
  const read = screen.getByTestId('count-read-number') as unknown as { props: { fontWeight?: number } };
  const abandoned = screen.getByTestId('count-abandoned-number') as unknown as { props: { fontWeight?: number } };
  expect(read.props.fontWeight).toBe(700);
  expect(abandoned.props.fontWeight).toBe(400);
});

test('stats: the counts section aggregates in "Toutes" mode', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Année : 2027' }));
  await user.press(screen.getByRole('button', { name: 'Toutes' }));

  // All years: 2025 has 3 READ + 1 ABANDONED, 2027 has 1 READ → 4 finished, 1 abandoned.
  const section = within(screen.getByTestId('stats-counts-section'));
  await waitFor(() => expect(section.getByText('4')).toBeTruthy()); // finished count, all years
  expect(section.getByText('1')).toBeTruthy(); // abandoned count, all years
});

// 2027 after a write elsewhere moved Livre F from READING to READ: 2 finished, legend gains BD.
const PAL_2027_AFTER_WRITE = ['---', 'endOfYear: 2028-02-28', '---', '', '## READ', '', '- Livre E ((manga))', '- Livre F ((BD))', ''].join('\n');

test('stats: a write elsewhere (store reloaded) recomputes the counts and legend at once, without re-navigation', async () => {
  const { providers, years, stats, palData, git } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  const section = within(screen.getByTestId('stats-counts-section'));
  await waitFor(() => expect(section.getByText('1')).toBeTruthy()); // 2027: 1 finished
  expect(screen.queryByTestId('legend-BD')).toBeNull();

  // A write done in another view (e.g. a move to READ on /pal) notified the RefreshPort →
  // PalDataStore.load() → data signal: the mounted /stats recomputes its scope immediately.
  git.readWorkFile.mockImplementation((rel: string) =>
    Promise.resolve(
      rel === '2027.md' ? PAL_2027_AFTER_WRITE : rel === '2025.md' ? PAL_2025 : JSON.stringify({ colors: { type: { roman: '#e6194b' } }, implicitTags: {} }),
    ),
  );
  palData.data.set({ year: '2027', read: [], abandoned: [], reading: [], toRead: [], implicitSource: null });

  await waitFor(() => expect(section.getByText('2')).toBeTruthy()); // 2 finished now
  await waitFor(() => expect(screen.getByTestId('legend-BD')).toBeTruthy());
  expect(screen.getByText('BD (50% / 1 livre)')).toBeTruthy();
});

test('stats: in single-year mode the "Lus par an" section is hidden and "Par mois" is shown instead', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  await waitFor(() => expect(screen.getByTestId('stats-type-section')).toBeTruthy());
  expect(screen.queryByTestId('stats-per-year-section')).toBeNull();
  // Year mode (resolved scope 2027, default bounds → 12 months): the "Par mois" section is last.
  // The fixture books have no dates → every month is 0/0 → all bars hidden, only initials stay.
  const perMonth = within(screen.getByTestId('stats-per-month-section'));
  expect(perMonth.getByText('Par mois')).toBeTruthy();
  expect(within(perMonth.getByTestId('group-2027-01')).getByText('J')).toBeTruthy();
  expect(within(perMonth.getByTestId('group-2027-12')).getByText('D')).toBeTruthy();
  expect(perMonth.queryByTestId('bar-read-2027-01')).toBeNull();
  expect(perMonth.queryByTestId('bar-abandoned-2027-12')).toBeNull();
  expect(perMonth.getByText('livres finis')).toBeTruthy();
  expect(perMonth.getByText('livres abandonnés')).toBeTruthy();
});

test('stats: in "Toutes" mode the last section is "Lus par an" — one bar pair per year, rotated counts, color legend', async () => {
  const { providers, years, stats } = await setup();
  await render(StatsComponent, { providers, inputs: { years, stats } });

  const user = userEvent.setup();
  await user.press(screen.getByRole('button', { name: 'Année : 2027' }));
  await user.press(screen.getByRole('button', { name: 'Toutes' }));

  // The section appears as the last chart section, titled "Lus par an", inside a horizontal scroll.
  await waitFor(() => expect(screen.getByTestId('stats-per-year-section')).toBeTruthy());
  // "Toutes" mode: no "Par mois" section.
  expect(screen.queryByTestId('stats-per-month-section')).toBeNull();
  const section = within(screen.getByTestId('stats-per-year-section'));
  expect(section.getByText('Lus par an')).toBeTruthy();
  expect(section.getByTestId('bars-scroll')).toBeTruthy();

  // One pair per year file (2025: 3 READ + 1 ABANDONED; 2027: 1 READ + 0 ABANDONED), year label under the pair.
  const y2025 = within(section.getByTestId('group-2025'));
  const y2027 = within(section.getByTestId('group-2027'));
  // Group width adapts to the widest label: "2025" (4 chars ≈ 32 px + 8 margin) > 2 bars (28 px) → 40 px.
  const groupEl = section.getByTestId('group-2025') as unknown as { props: { width?: number } };
  expect(groupEl.props.width).toBe(40);
  expect(y2025.getByText('2025')).toBeTruthy();
  expect(y2027.getByText('2027')).toBeTruthy();
  expect(y2025.getByTestId('bar-read-2025')).toBeTruthy();
  expect(y2025.getByTestId('bar-abandoned-2025')).toBeTruthy();
  expect(y2027.getByTestId('bar-read-2027')).toBeTruthy();
  expect(y2027.getByTestId('bar-abandoned-2027')).toBeTruthy();

  // Counts above the bars: 3 (unique), 0 (unique), and two 1s (2025 abandoned, 2027 read).
  expect(y2025.getByText('3')).toBeTruthy();
  expect(y2025.getByText('1')).toBeTruthy();
  expect(y2027.getByText('1')).toBeTruthy();
  expect(y2027.getByText('0')).toBeTruthy();

  // The count labels are rotated -90° and never wrap nor ellipsize: numberOfLines=1 on a 40 px
  // wide slot (3 digits fit on one line, so no "…").
  const count = y2025.getByTestId('bar-count-read-2025') as unknown as { props: { transform?: { rotate: string }[]; numberOfLines?: number } };
  expect(count.props.transform).toEqual([{ rotate: '-90deg' }]);
  expect(count.props.numberOfLines).toBe(1);
  const wrap = y2025.getByTestId('count-wrap-read-2025') as unknown as { props: { width?: number; style?: { width?: number } } };
  expect(wrap.props.width ?? wrap.props.style?.width).toBe(40);

  // Legend under the chart: which color means what.
  expect(section.getByText('livres finis')).toBeTruthy();
  expect(section.getByText('livres abandonnés')).toBeTruthy();
});

// 2025 with bounds 2025-07-01..2025-12-31 (6 months J A S O N D): one READ ended in Aug, one ABANDONED started in Aug.
const PAL_DATED_2025 = [
  '---',
  'startOfYear: 2025-07-01',
  'endOfYear: 2025-12-31',
  '---',
  '',
  '## READ',
  '',
  '- Livre A ((roman)) [ended = 2025-08-14]',
  '',
  '## ABANDONED',
  '',
  '- Livre E ((BD)) [started = 2025-08-20]',
  '',
].join('\n');

test('stats: in year mode "Par mois" shows one bar pair per month of the range, zero bars hidden, month initials as labels', async () => {
  const m = mocks({ palByYear: { 2025: PAL_DATED_2025 } });
  const years = [2025];
  const stats = (await runInInjectionContext(Injector.create({ providers: m.providers as never }), () => statsResolver({} as never, {} as never))) as StatsData;
  await render(StatsComponent, { providers: m.providers, inputs: { years, stats } });

  // Resolved scope 2025 (year mode): "Par mois" present, "Lus par an" absent.
  await waitFor(() => expect(screen.getByTestId('stats-per-month-section')).toBeTruthy());
  expect(screen.queryByTestId('stats-per-year-section')).toBeNull();
  const section = within(screen.getByTestId('stats-per-month-section'));
  expect(section.getByText('Par mois')).toBeTruthy();

  // 6 month groups (Jul..Dec 2025), labeled with the French initials J A S O N D.
  for (const [key, initial] of [
    ['2025-07', 'J'],
    ['2025-08', 'A'],
    ['2025-09', 'S'],
    ['2025-10', 'O'],
    ['2025-11', 'N'],
    ['2025-12', 'D'],
  ] as const) {
    const g = within(section.getByTestId(`group-${key}`));
    expect(g.getByText(initial)).toBeTruthy();
  }

  // August has 1 read + 1 abandoned → both bars and counts shown (two "1" labels).
  const aug = within(section.getByTestId('group-2025-08'));
  expect(aug.getByTestId('bar-read-2025-08')).toBeTruthy();
  expect(aug.getByTestId('bar-abandoned-2025-08')).toBeTruthy();
  expect(aug.getAllByText('1')).toHaveLength(2);

  // July is 0/0 → bar AND count hidden, initial stays.
  const jul = within(section.getByTestId('group-2025-07'));
  expect(jul.getByText('J')).toBeTruthy();
  expect(jul.queryByTestId('bar-read-2025-07')).toBeNull();
  expect(jul.queryByTestId('bar-count-read-2025-07')).toBeNull();
  expect(jul.queryByTestId('bar-abandoned-2025-07')).toBeNull();

  // Month labels are 1 char → group width stays the base two bars (2 × 14 = 28 px).
  const monthGroup = section.getByTestId('group-2025-07') as unknown as { props: { width?: number } };
  expect(monthGroup.props.width).toBe(28);
});
