import { expect, test } from 'vitest';
import { addItemToStatus, coversDate, isoDateLocal, itemsOf, moveItem, moveItemToStatus, parsePal, replaceItemLine, withoutEndedTag, withEndedTag, withStartedTag } from './pal.ts';

const EXAMPLE = `---
startOfYear: 2026-03-01
endOfYear: 2027-02-28
---

# 2026

## READ

- Le retour à la terre Tome 1 ((BD)) {bibliothèque Trémentines} [auteur = Jean-Yves Ferri] [auteur = Manu Larcenet] [[emprunté]]
- Colorer le monde / Qui possède la Lune ((roman)) [auteur = Mu Ming] [ended = 2026-12-03]

## ABANDONED

- Lovecraft - Je suis Providence ((biographie)) {XTeink X4}

## READING

- Le Halo des Ombres - Cycle 1 - L'Académie de Santhoryne ((roman)) [auteur = Viviane De Clairval] [auteur = Céline De Clairval] {XTeink X4}
- Les Désastreuses Aventures des Orphelins Baudelaire Tome 13 ((roman)) {bibliothèque Trémentines} [auteur = Lemony Snicket] [started = 2026-12-03]

## TO READ

- Manga Issoho Tome 5 ((manga)) [[neuf]]
- One Piece Tome 9 ((manga)) [[ebook]] [auteur = Eiichiro Oda] {Kindle Scribe}
- One Piece Tome 10 [type = manga] [bought-state = ebook] [auteur = Eiichiro Oda] [source = Kindle Scribe]
`;

test('parsePal reads frontmatter, title and sections', () => {
  const pal = parsePal(EXAMPLE, '2026.md');
  expect(pal.frontmatter).toEqual({ startOfYear: '2026-03-01', endOfYear: '2027-02-28' });
  expect(pal.title).toBe('2026');
  expect(pal.items).toHaveLength(8);
});

test('parseItemLine reads [language = …] into item.language (not into extra)', () => {
  const pal = parsePal('## TO READ\n\n- A ((roman)) [language = english] [foo = bar]\n', '2026.md');
  expect(pal.items[0]?.language).toBe('english');
  expect(pal.items[0]?.extra).toEqual({ foo: 'bar' });
});

test('statuses come from the section, unknown sections are ignored', () => {
  const pal = parsePal(EXAMPLE + '\n## WHATEVER\n\n- Ignored ((BD))\n', '2026.md');
  expect(itemsOf(pal, 'READ')).toHaveLength(2);
  expect(itemsOf(pal, 'ABANDONED')).toHaveLength(1);
  expect(itemsOf(pal, 'READING')).toHaveLength(2);
  expect(itemsOf(pal, 'TO_READ')).toHaveLength(3);
  expect(pal.items.some((i) => i.title === 'Ignored')).toBe(false);
});

test('shortcuts normalize to canonical keys; auteur aggregates; comma stays in the value', () => {
  const pal = parsePal(EXAMPLE, '2026.md');
  const [terre] = itemsOf(pal, 'READ');
  expect(terre.type).toBe('BD');
  expect(terre.source).toBe('bibliothèque Trémentines');
  expect(terre.boughtState).toBe('emprunté');
  expect(terre.authors).toEqual(['Jean-Yves Ferri', 'Manu Larcenet']);
  const [tome10] = itemsOf(pal, 'TO_READ').filter((i) => i.title.startsWith('One Piece Tome 10'));
  expect(tome10.type).toBe('manga'); // long form [type = manga]
  expect(tome10.boughtState).toBe('ebook'); // long form [bought-state = ebook]
  expect(tome10.source).toBe('Kindle Scribe');
  const withComma = parsePal('- King, Stephen ((roman)) [auteur = King, Stephen]\n', 'x.md');
  // section-less file has no items; put it under a section
  const pal2 = parsePal('## TO READ\n\n- X ((roman)) [auteur = King, Stephen]\n', 'x.md');
  expect(pal2.items[0].authors).toEqual(['King, Stephen']);
  expect(withComma.items).toHaveLength(0);
});

test('coversDate uses the frontmatter range, both ends inclusive; no range → false', () => {
  const pal = parsePal(EXAMPLE, '2026.md');
  expect(coversDate(pal, new Date('2026-03-01T12:00:00Z'))).toBe(true);
  expect(coversDate(pal, new Date('2027-02-28T23:00:00Z'))).toBe(true);
  expect(coversDate(pal, new Date('2026-02-28T23:00:00Z'))).toBe(false);
  expect(coversDate(pal, new Date('2027-03-01T00:00:00Z'))).toBe(false);
  const noRange = parsePal('# 2026\n', '2026.md');
  expect(coversDate(noRange, new Date('2026-06-01T12:00:00Z'))).toBe(false);
});

test('title stops at the first spaced metadata; unspaced parens stay in the title', () => {
  const pal = parsePal('## TO READ\n\n- Titre (sous-titre) ((BD)) [language = english]\n', 'x.md');
  const it = pal.items[0];
  expect(it.title).toBe('Titre (sous-titre)');
  expect(it.type).toBe('BD');
  expect(it.language).toBe('english'); // first-class key since the "Langue" color group
  expect(it.extra).toEqual({}); // unknown keys are kept as-is, known ones are not
  expect(it.origin).toEqual({ file: 'x.md', line: 3 });
});

test('moveItemToStatus moves the line to the end of an existing target section', () => {
  const src = [
    '## TO READ',
    '',
    '- A ((roman))',
    '- B ((roman))',
    '',
    '## READING',
    '',
    '- C ((roman))',
    '',
  ].join('\n');
  // Move line 3 ("- A") to READING: it lands after "- C", at the end of the section.
  const next = moveItemToStatus(src, 3, 'READING');
  expect(next).toBe(['## TO READ', '', '- B ((roman))', '', '## READING', '', '- C ((roman))', '- A ((roman))', ''].join('\n'));
});

test('moveItemToStatus creates a missing target section at the end of the file', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  const next = moveItemToStatus(src, 3, 'ABANDONED');
  expect(next).toBe(['## READING', '', '## ABANDONED', '', '- C ((roman))', ''].join('\n'));
});

test('moveItemToStatus to TO READ uses the "## TO READ" header spelling', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  const next = moveItemToStatus(src, 3, 'TO_READ');
  // The emptied source section keeps its header; the new section is created at EOF.
  expect(next).toBe(['## READING', '', '## TO READ', '', '- C ((roman))', ''].join('\n'));
});

test('moveItemToStatus returns null for a non-item line and keeps the source otherwise', () => {
  const src = ['## READING', '', '- C ((roman))', ''].join('\n');
  expect(moveItemToStatus(src, 1, 'READ')).toBeNull(); // header line
  expect(moveItemToStatus(src, 2, 'READ')).toBeNull(); // blank line
  expect(moveItemToStatus(src, 99, 'READ')).toBeNull(); // out of range
});

test('withStartedTag appends [started = <date>] to the item line', () => {
  const src = ['## TO READ', '', '- A ((roman)) [auteur = X]', ''].join('\n');
  expect(withStartedTag(src, 3, '2026-06-10')).toBe(
    ['## TO READ', '', '- A ((roman)) [auteur = X] [started = 2026-06-10]', ''].join('\n'),
  );
});

test('withStartedTag never overwrites an existing started tag', () => {
  const src = ['## TO READ', '', '- A ((roman)) [started = 2026-01-05]', ''].join('\n');
  expect(withStartedTag(src, 3, '2026-06-10')).toBe(src);
});

test('withStartedTag leaves non-item lines unchanged', () => {
  const src = ['## TO READ', '', '- A ((roman))', ''].join('\n');
  expect(withStartedTag(src, 1, '2026-06-10')).toBe(src); // header
  expect(withStartedTag(src, 2, '2026-06-10')).toBe(src); // blank
  expect(withStartedTag(src, 99, '2026-06-10')).toBe(src); // out of range
});

test('withEndedTag appends [ended = <date>] to the item line', () => {
  const src = ['## READING', '', '- A ((roman)) [started = 2026-01-05]', ''].join('\n');
  expect(withEndedTag(src, 3, '2026-06-10')).toBe(
    ['## READING', '', '- A ((roman)) [started = 2026-01-05] [ended = 2026-06-10]', ''].join('\n'),
  );
});

test('withEndedTag REPLACES an existing ended tag (re-read updates the finish date)', () => {
  const src = ['## READING', '', '- A ((roman)) [ended = 2026-01-05]', ''].join('\n');
  expect(withEndedTag(src, 3, '2026-06-10')).toBe(
    ['## READING', '', '- A ((roman)) [ended = 2026-06-10]', ''].join('\n'),
  );
});

test('withoutEndedTag removes the ended tag and keeps the rest of the line', () => {
  const src = ['## READING', '', '- A ((roman)) [started = 2026-01-05] [ended = 2026-06-10]', ''].join('\n');
  expect(withoutEndedTag(src, 3)).toBe(['## READING', '', '- A ((roman)) [started = 2026-01-05]', ''].join('\n'));
});

test('withoutEndedTag is a no-op when there is no ended tag or the line is not an item', () => {
  const src = ['## READING', '', '- A ((roman))', ''].join('\n');
  expect(withoutEndedTag(src, 3)).toBe(src);
  expect(withoutEndedTag(src, 1)).toBe(src); // header
  expect(withoutEndedTag(src, 99)).toBe(src); // out of range
});

test('replaceItemLine replaces the item line content, re-adding the dash', () => {
  const src = ['## TO READ', '', '- A ((roman)) [auteur = X]', '- B ((manga))', ''].join('\n');
  expect(replaceItemLine(src, 3, 'A ((BD)) [auteur = Y]')).toBe(
    ['## TO READ', '', '- A ((BD)) [auteur = Y]', '- B ((manga))', ''].join('\n'),
  );
  // A text that already starts with a dash is kept as-is.
  expect(replaceItemLine(src, 4, '- B ((manga)) [[neuf]]')).toBe(
    ['## TO READ', '', '- A ((roman)) [auteur = X]', '- B ((manga)) [[neuf]]', ''].join('\n'),
  );
  // Non-item lines are rejected.
  expect(replaceItemLine(src, 1, 'X')).toBeNull();
  expect(replaceItemLine(src, 99, 'X')).toBeNull();
});

test('isoDateLocal formats a local date as yyyy-MM-dd', () => {
  expect(isoDateLocal(new Date(2026, 5, 9, 23, 59))).toBe('2026-06-09');
  expect(isoDateLocal(new Date(2026, 0, 5))).toBe('2026-01-05');
});

test('addItemToStatus "top" inserts the line as first item of the section, keeping the blank under the header', () => {
  const src = ['## TO READ', '', '- A ((roman))', '- B ((roman))', ''].join('\n');
  // The typed text has no leading dash; it is added.
  const next = addItemToStatus(src, 'C ((roman))', 'TO_READ', 'top');
  expect(next).toBe(['## TO READ', '', '- C ((roman))', '- A ((roman))', '- B ((roman))', ''].join('\n'));
});

test('addItemToStatus "bottom" appends the line at the end of the section', () => {
  const src = ['## TO READ', '', '- A ((roman))', '', '## READING', '', '- D ((roman))', ''].join('\n');
  const next = addItemToStatus(src, 'C ((roman)) [auteur = X]', 'TO_READ', 'bottom');
  expect(next).toBe(['## TO READ', '', '- A ((roman))', '- C ((roman)) [auteur = X]', '', '## READING', '', '- D ((roman))', ''].join('\n'));
});

test('addItemToStatus creates a missing section at the end of the file', () => {
  const src = ['## READING', '', '- D ((roman))', ''].join('\n');
  const next = addItemToStatus(src, 'C ((roman))', 'TO_READ', 'bottom');
  expect(next).toBe(['## READING', '', '- D ((roman))', '', '## TO READ', '', '- C ((roman))', ''].join('\n'));
});

test('addItemToStatus returns null for blank text and keeps a leading dash as-is', () => {
  const src = ['## TO READ', '', '- A ((roman))', ''].join('\n');
  expect(addItemToStatus(src, '   ', 'TO_READ', 'top')).toBeNull();
  expect(addItemToStatus(src, '- C ((roman))', 'TO_READ', 'top')).toBe(
    ['## TO READ', '', '- C ((roman))', '- A ((roman))', ''].join('\n'),
  );
});

test('moveItem "top" moves the line to the first item of its own section', () => {
  const src = ['## READING', '', '- A ((roman))', '- B ((roman))', '- C ((roman))', ''].join('\n');
  const next = moveItem(src, 5, 'READING', 'top'); // "- C" to the top
  expect(next).toBe(['## READING', '', '- C ((roman))', '- A ((roman))', '- B ((roman))', ''].join('\n'));
});

test('moveItem "bottom" within the same section appends at the end of it', () => {
  const src = ['## READING', '', '- A ((roman))', '- B ((roman))', ''].join('\n');
  const next = moveItem(src, 3, 'READING', 'bottom');
  expect(next).toBe(['## READING', '', '- B ((roman))', '- A ((roman))', ''].join('\n'));
});
