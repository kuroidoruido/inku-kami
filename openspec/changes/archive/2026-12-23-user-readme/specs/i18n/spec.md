# Spec Delta

## Purpose

Scope the "documentation stays English" exclusion to `docs/`: the root `README.md` is bilingual English/French by explicit owner decision (user-facing presentation), while `docs/` remains 100% English.

## ADDED Requirements

### Requirement: Translation completion reported as a committed JSON (badge feed), never a CI gate

The system SHALL have `scripts/po-to-ts.mjs` (run via `npm run i18n`) also write `badges/translations.json` — `{ "<locale>": <pct> }`, the percentage of the `fr` catalog's msgids present in each locale's `locales/<locale>.po` (`fr` itself always 100) — committed to the repo so the README's shields.io dynamic JSON badge (raw.githubusercontent URL) can display it. Missing keys SHALL NOT fail CI: the runtime fallback chain (active locale → fr → raw key) makes them harmless; the JSON only REPORTS the current translation state.

#### Scenario: JSON reflects the real coverage

- **WHEN** `en.po` covers 97% of fr's keys and `npm run i18n` runs
- **THEN** `badges/translations.json` holds `"en": 97` and `"fr": 100`, and CI stays green

#### Scenario: JSON regenerated with the catalogs

- **WHEN** any `locales/*.po` changes and `npm run i18n` runs
- **THEN** both the generated TS catalogs and `badges/translations.json` are rewritten together

#### Scenario: CI commits the regenerated JSON with [skip ci] — no CI loop

- **WHEN** a change to `locales/*.po` lands on main and CI runs `npm run i18n`, producing a different `badges/translations.json`
- **THEN** the CI job commits and pushes the updated JSON with `[skip ci]` in the commit message (honored by GitHub Actions), so that push triggers NO new workflow run — regenerate → commit → CI → regenerate cannot loop. The badge always reflects main's real translation state without any manual step.

## MODIFIED Requirements

### Requirement: Exclusions — commit messages, logs, PAL data, docs stay untranslated; README bilingual

The system SHALL NOT translate git commit messages, log lines, PAL file content, or the documentation in `docs/` (100% English; only the app's display is translated). The root `README.md` is the single exception: it is a user-facing presentation, bilingual English (first) then French, under one `# Inku Kami` title with links to each language section (owner decision).

#### Scenario: README is bilingual

- **WHEN** a reader opens `README.md`
- **THEN** the English section comes first under the title links, followed by the French section

#### Scenario: docs/ stays English

- **WHEN** any file under `docs/` is read
- **THEN** it is 100% English, as before
