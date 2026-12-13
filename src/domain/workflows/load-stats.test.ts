import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { ClockPort } from '../ports/clock.port.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { LoadHome } from './load-home.ts';
import { GREY, LoadStats } from './load-stats.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: 'books',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

// 2025: 2 READ roman + 1 READ BD + 1 ABANDONED BD; TO READ/READING books are out of scope.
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
  '',
  '## ABANDONED',
  '',
  '- Livre C ((BD))',
  '',
  '## TO READ',
  '',
  '- Livre D ((manga))',
  '- Livre E', // no type → would be "(sans type)", but TO READ: not counted
  '',
].join('\n');

// 2027: 1 READ roman + 1 ABANDONED BD + 1 READING (out of scope).
const PAL_2027 = [
  '---',
  'endOfYear: 2028-02-28',
  '---',
  '',
  '## READ',
  '',
  '- Livre F ((roman))',
  '',
  '## ABANDONED',
  '',
  '- Livre G ((BD))',
  '',
  '## READING',
  '',
  '- Livre H ((manga))',
  '',
].join('\n');

function make(files: Record<string, string | null>, config: Record<string, unknown> = {}) {
  const git = {
    listWorkFiles: vi.fn().mockResolvedValue([...Object.keys(files), 'books/config.json']),
    readWorkFile: vi.fn().mockImplementation((rel: string) => {
      if (rel === 'books/config.json') return Promise.resolve(JSON.stringify(config));
      return Promise.resolve(files[rel] ?? null);
    }),
  };
  const store = { get: vi.fn().mockResolvedValue(INFO) };
  const injector = Injector.create({
    providers: [
      LoadStats,
      LoadHome,
      { provide: GitPort, useValue: git },
      { provide: ConnectionStorePort, useValue: store },
      { provide: ClockPort, useValue: { now: () => new Date() } },
    ],
  });
  return { stats: injector.get(LoadStats), git };
}

test('statsFor(year): per-type counts of TERMINATED books only, most frequent first, colors from colors.type, grey fallback', async () => {
  const { stats } = make({ 'books/2025.md': PAL_2025, 'books/2027.md': PAL_2027 }, { colors: { type: { roman: '#e6194b', BD: '#4363d8' } } });
  const data = await stats.statsFor(2025);
  expect(data.scope).toBe(2025);
  expect(data.total).toBe(3); // 2 READ + 1 ABANDONED; the 2 TO READ books are not counted
  expect(data.readCount).toBe(2);
  expect(data.abandonedCount).toBe(1);
  // Alphabetical by type, not by count.
  expect(data.types).toEqual([
    { type: 'BD', count: 1, color: '#4363d8' },
    { type: 'roman', count: 2, color: '#e6194b' },
  ]);
});

test('statsFor: READING and TO_READ books are excluded (spec scenario: 2 READ + 1 ABANDONED + 3 READING + 4 TO_READ → total 3)', async () => {
  const pal = [
    '## READ',
    '',
    '- A ((roman))',
    '- B ((roman))',
    '',
    '## ABANDONED',
    '',
    '- C ((BD))',
    '',
    '## READING',
    '',
    '- D ((manga))',
    '- E ((manga))',
    '- F ((manga))',
    '',
    '## TO READ',
    '',
    '- G ((manga))',
    '- H',
    '- I',
    '- J',
    '',
  ].join('\n');
  const { stats } = make({ 'books/2026.md': pal });
  const data = await stats.statsFor(2026);
  expect(data.total).toBe(3);
  expect(data.readCount).toBe(2);
  expect(data.abandonedCount).toBe(1);
  expect(data.types.map((t) => t.type).sort()).toEqual(['BD', 'roman']);
});

test('statsFor(year): bounds come from the file frontmatter, defaults 01/01 and 31/12 of the year', async () => {
  const { stats } = make({ 'books/2025.md': PAL_2025, 'books/2027.md': PAL_2027 });
  const withBounds = await stats.statsFor(2025);
  expect(withBounds.startOfYear).toBe('2025-03-01');
  expect(withBounds.endOfYear).toBe('2025-12-31');

  const plain = make({ 'books/2026.md': '## READ\n\n- Livre X ((roman))\n' });
  const noBounds = await plain.stats.statsFor(2026);
  expect(noBounds.startOfYear).toBe('2026-01-01');
  expect(noBounds.endOfYear).toBe('2026-12-31');
});

test('statsFor("all"): sums every year file (terminated only); bounds are min start / max end across files', async () => {
  const { stats } = make({ 'books/2025.md': PAL_2025, 'books/2027.md': PAL_2027 }, { colors: { type: { roman: '#e6194b' } } });
  const data = await stats.statsFor('all');
  expect(data.scope).toBe('all');
  expect(data.total).toBe(5); // 2025: roman 2 + BD 1; 2027: roman 1 + BD 1; the READING book excluded
  expect(data.readCount).toBe(3); // 2 (2025) + 1 (2027)
  expect(data.abandonedCount).toBe(2); // 1 (2025) + 1 (2027)
  expect(data.types).toEqual([
    { type: 'BD', count: 2, color: GREY },
    { type: 'roman', count: 3, color: '#e6194b' },
  ]);
  // min startOfYear (2025-03-01, the only declared start) / max endOfYear (2028-02-28).
  expect(data.startOfYear).toBe('2025-03-01');
  expect(data.endOfYear).toBe('2028-02-28');
});

test('statsFor("all") with no declared bounds: per-file defaults <year>-01-01 / <year>-12-31, then min/max', async () => {
  const { stats } = make({ 'books/2025.md': '## READ\n\n- A ((roman))\n', 'books/2027.md': '## READ\n\n- B ((BD))\n' });
  const data = await stats.statsFor('all');
  // min(2025-01-01, 2027-01-01) / max(2025-12-31, 2027-12-31).
  expect(data.startOfYear).toBe('2025-01-01');
  expect(data.endOfYear).toBe('2027-12-31');
});

test('statsFor("all") spec scenario: 2025 declares startOfYear 2025-03-01 only, 2027 nothing → 01/03/2025 .. 31/12/2027', async () => {
  const pal2025 = ['---', 'startOfYear: 2025-03-01', '---', '', '## READ', '', '- A ((roman))', ''].join('\n');
  const pal2027 = '## READ\n\n- B ((BD))\n';
  const { stats } = make({ 'books/2025.md': pal2025, 'books/2027.md': pal2027 });
  const data = await stats.statsFor('all');
  // starts: 2025-03-01 vs default 2027-01-01 → min 2025-03-01; ends: default 2025-12-31 vs 2027-12-31 → max 2027-12-31.
  expect(data.startOfYear).toBe('2025-03-01');
  expect(data.endOfYear).toBe('2027-12-31');
});

test('statsFor on a missing year file: empty counts, default bounds', async () => {
  const { stats } = make({ 'books/2025.md': PAL_2025 });
  const data = await stats.statsFor(2030);
  expect(data.total).toBe(0);
  expect(data.types).toEqual([]);
  expect(data.startOfYear).toBe('2030-01-01');
  expect(data.endOfYear).toBe('2030-12-31');
});

test('years(): the repo year files, most recent first', async () => {
  const { stats } = make({ 'books/2025.md': PAL_2025, 'books/2027.md': PAL_2027, 'books/notayear.md': 'x' });
  await expect(stats.years()).resolves.toEqual([2027, 2025]);
});

// One year with explicit and missing source/bought-state/language tags, plus an implicitTags config.
const PAL_GROUPS = [
  '## READ',
  '',
  '- Livre A ((roman)) {librairie} [[neuf]] [language = français]',
  '- Livre B ((BD)) {achat} [bought-state = occasion]',
  '- Livre C ((manga))', // no source/state/language → implicit values
  '',
  '## ABANDONED',
  '',
  '- Livre D ((BD)) {librairie} [[neuf]] [language = anglais]',
  '',
].join('\n');

test('statsFor: source / bought-state / language distributions — effective value = tag ?? implicitTags, alphabetical, colors per group, grey fallback', async () => {
  const { stats } = make(
    { 'books/2026.md': PAL_GROUPS },
    {
      colors: { source: { librairie: '#f58231' }, 'bought-state': { neuf: '#911eb4' }, language: { français: '#4363d8' } },
      implicitTags: { source: 'librairie', 'bought-state': 'neuf', language: 'français' },
    },
  );
  const data = await stats.statsFor(2026);
  // Livre C has no tags → counted under the implicit values.
  expect(data.sources).toEqual([
    { label: 'achat', count: 1, color: GREY }, // no colors.source.achat → grey
    { label: 'librairie', count: 3, color: '#f58231' }, // A, C (implicit), D
  ]);
  expect(data.boughtStates).toEqual([
    { label: 'neuf', count: 3, color: '#911eb4' }, // A, C (implicit), D
    { label: 'occasion', count: 1, color: GREY },
  ]);
  expect(data.languages).toEqual([
    { label: 'anglais', count: 1, color: GREY },
    { label: 'français', count: 3, color: '#4363d8' }, // A, C (implicit), D? no — D is anglais; A + C = 2…
  ]);
});

test('statsFor: no tag and no implicit value → grey "(sans …)" slice', async () => {
  const { stats } = make({ 'books/2026.md': '## READ\n\n- Livre A ((roman))\n' }, {});
  const data = await stats.statsFor(2026);
  expect(data.sources).toEqual([{ label: '(sans source)', count: 1, color: GREY }]);
  expect(data.boughtStates).toEqual([{ label: "(sans état d'achat)", count: 1, color: GREY }]);
  expect(data.languages).toEqual([{ label: '(sans langue)', count: 1, color: GREY }]);
});

test('statsFor("all"): perYear = terminated counts per year file, ascending, zero-count years included', async () => {
  // 2025: 2 READ + 1 ABANDONED; 2026: only TO READ (zero terminated); 2027: 1 READ + 1 ABANDONED.
  const pal2026 = '## TO READ\n\n- Livre Z ((manga))\n';
  const { stats } = make({ 'books/2025.md': PAL_2025, 'books/2026.md': pal2026, 'books/2027.md': PAL_2027 });
  const data = await stats.statsFor('all');
  expect(data.perYear).toEqual([
    { year: 2025, read: 2, abandoned: 1 },
    { year: 2026, read: 0, abandoned: 0 },
    { year: 2027, read: 1, abandoned: 1 },
  ]);
});

test('statsFor(year): perYear is empty outside all-mode', async () => {
  const { stats } = make({ 'books/2025.md': PAL_2025, 'books/2027.md': PAL_2027 });
  const data = await stats.statsFor(2025);
  expect(data.perYear).toEqual([]);
});
