# PAL (Pile À Lire / To-Read Stack) Format Specification

Versioned markdown format backed by git, backend of the Inku Kami app (ng-native + Expo, Android).

## 1. File

One file = one annual PAL: `2026.md`, `2027.md`…

```markdown
---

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
```

### Document structure

- **Frontmatter** (YAML, optional): PAL year metadata. `startOfYear` / `endOfYear` in ISO format (`YYYY-MM-DD`) because the PAL year does not coincide with the calendar year. Free-form keys, not interpreted by the item parser.
- **Level-1 heading**: required, for human readability. Not interpreted by the parser.
- **Level-2 sections** (`##`): the reading status is **the section = source of truth**. Recommended order: `READ`, `ABANDONED`, `READING`, `TO READ`. The parser accepts any order, and unknown sections are **ignored** (silently).
- **Items**: one line per item, `-` prefix (bullet list).

### Canonical reading statuses

| Section     | Semantics                                |
| ----------- | ---------------------------------------- |
| `TO READ`   | not started                              |
| `READING`   | in progress (item should have `started`) |
| `READ`      | finished (item should have `ended`)      |
| `ABANDONED` | stopped without finishing                |

The app can flag (without blocking) inconsistencies: READ item without `ended`, READING without `started`, etc.

**Transition rules:** moving an item TO `READING` (from `TO READ`, or back from `READ` /
`ABANDONED`) appends ` [started = <today>]` (`YYYY-MM-DD`, local date) to its line when it has
none — an existing `started` tag is never overwritten, a mistaken move must not erase the
original start date. Moving from `READING` to `READ` sets `[ended = <today>]`, REPLACING an
existing `ended` tag (a re-read updates the finish date). Moving an item to `ABANDONED`
removes its `ended` tag, if any — an abandoned book has no finish date.

## 2. Item line grammar

```ebnf
line       = "- " , title , { " " , meta } , [ " " ] ;
title      = ? any text not containing " ((" , " {" , " [[" , " [" preceded by a space ? ;
meta       = type_meta | source_meta | state_meta | kv_meta ;
type_meta  = "((" , value , "))" ;
source_meta= "{" , value , "}" ;
state_meta = "[[" , value , "]]" ;
kv_meta    = "[" , key , "=" , value , "]" ;  (* written "[key = value]" with spaces around "=" *)
value      = ? text without the closing delimiter, nor "=" for a key value ? ;
key        = ? identifier (letters, digits, hyphens) ? ;
```

**Binding rules:**

1. **Mandatory space** before each metadata block. `Title((BD))` = title containing the text `((BD))`, not a type.
2. **Metadata comes after the title**, any order.
3. A simple parenthesis `(...)` without a space before **is part of the title** and is never a type.
4. Values without internal delimiters: a `[key = value]` value cannot contain `]` or `=`. A `((...))` value cannot contain `))`. If ever needed, add an escape syntax (`\)`), not needed in v1.

## 3. Normalization (shortcuts → canonical keys)

The parser normalizes everything into canonical keys. Three equivalent writings:

| Shortcut          | Long form                  | Canonical key         |
| ----------------- | -------------------------- | --------------------- |
| `((BD))`          | `[type = BD]`              | `type: string`        |
| `{Kindle Scribe}` | `[source = Kindle Scribe]` | `source: string`      |
| `[[neuf]]`        | `[bought-state = neuf]`    | `boughtState: string` |

`bought-state` vocabulary (open, not fixed): `neuf` (new), `occasion` (used), `ebook`, `emprunté` (borrowed), … The entry `emprunté` is an assumed `bought-state` (even though it could be deduced from the source), to make stats easier. Semantics: `emprunté` describes **exclusively the initial state when the copy comes into the reader's hands**; any eventual return is not tracked (no `rendu`/returned state).

### Recognized default keys

| Key            | Type       | Notes                                                                |
| -------------- | ---------- | -------------------------------------------------------------------- |
| `type`         | `string`   | BD (comic), roman (novel), manga, biographie (biography)…            |
| `source`       | `string`   | where the copy is located (library, device)                          |
| `bought-state` | `string`   | see vocabulary above                                                 |
| `auteur`       | `string[]` | **repeatable**: `[auteur = X] [auteur = Y]` aggregated into an array |
| `started`      | `string`   | ISO `YYYY-MM-DD`                                                     |
| `ended`        | `string`   | ISO `YYYY-MM-DD`                                                     |
| `note`         | `string`   | e.g. `4/5` (reserved, future use)                                    |

**Repeated keys:** any key other than the single-value ones (`type`, `source`, `bought-state`, `started`, `ended`, `note`) is aggregated into an array if repeated. For single-value keys, a repetition is a warning (last one wins) in order to keep the grammar simple.

**Comma:** `[auteur = King, Stephen]` is ONE value (the comma is part of the name, handy for sorting). Two authors = two blocks. Never split on comma.

**Unknown keys:** kept as-is (forward compat), surfaced in autocomplete.

**Canonical reformatting order** (the app's formatter rewrites to): `title ((type)) {source} [[bought-state]] [other keys = value]…`

## 4. TypeScript schema

```typescript
type ReadStatus = 'READ' | 'ABANDONED' | 'READING' | 'TO_READ';

interface PalYear {
  /** frontmatter metadata, free-form keys */
  frontmatter: Record<string, string>;
  /** raw level-1 title */
  title: string;
  items: PalItem[];
}

interface PalItem {
  /** status = section containing the item (source of truth) */
  status: ReadStatus;
  /** title: everything before the first metadata */
  title: string;
  type?: string;
  source?: string;
  boughtState?: string;
  authors: string[];
  started?: string; // ISO date
  ended?: string; // ISO date
  note?: string;
  /** unknown or extension keys, kebab-case prefix preserved */
  extra: Record<string, string>;
  /** original line (1-based) and file, for diagnostics */
  origin: { file: string; line: number };
}
```

## 5. Git sync (architecture reminder)

- Bare local repository in the Expo FileSystem sandbox, manipulated by `isomorphic-git`.
- Transport **Smart HTTP(S)** only (compatible with GitHub, GitLab, Gitea, Forgejo, any `git http-backend`).
- Auth: PAT token per server, stored in `expo-secure-store`, referenced from the repository's `config.json` (never the token itself).
- Sync flow: `commit` → `pull --rebase` → `push`; if push is rejected, `pull --rebase` and retry once; real conflict = user alert.
- Commit messages: book actions commit `<year> - add/move/reorder <title>…` (one line per
  action, batched per burst); the username change commits `chore(inku-kami): update username`
  (or `chore(<rootPath>): update username` in a subfolder — `updateUsernameCommitMessage()` in
  `commit-message.ts`); the app-language change commits `chore(inku-kami): update language`
  (same scoping rule — `languageCommitMessage()`). A bare `chore(…): update` is never committed.
- `config.json` (repo root or `<rootPath>`) also holds the optional `language` field:
  `"system" | "fr" | "en"`, the app-language choice of the /settings "General" section. Absent
  or `"system"` means the phone's language decides (fr* → fr, anything else → en); the field is
  applied at app startup and written on save.
- One file per year = isolated annual diffs, conflicts across years virtually impossible.

## 6. Settled decisions

1. **Unknown sections**: ignored, without warning.
2. **Aberrant dates** (`started`/`ended` outside the PAL's `[startOfYear, endOfYear]`, or in the future): warn, nothing more. No blocking, no correction.
3. **`emprunté` (borrowed)**: describes only the initial state when the copy arrives. No return tracking, no `rendu` (returned) state.
4. **Escaping**: none in v1. A title therefore cannot contain `((`, `{`, `[[` or `[` preceded by a space (documented, accepted limitation).
