# Tasks

## 1. Tooling: PO source + generation script

- [x] 1.1 Add `pofile` as a devDependency; create `locales/fr.po` scaffold (header + `Plural-Forms: nplurals=2; plural=(n==1?0:1);`, empty for now)
- [x] 1.2 `scripts/po-to-ts.mjs`: parse `locales/*.po` with `pofile`, map plural `msgstr[i]` to CLDR category sub-keys by probing the locale's rule, emit sorted `src/domain/i18n/generated/<locale>.ts` (`as const` + `CatalogKey` from `fr`), skip obsolete entries, warn on fuzzy; wire `npm run i18n`
- [x] 1.3 Ignore `src/domain/i18n/generated/**` in `biome.json`; add a unit test for the generator (simple entry, plural entry, escaping, interpolation passthrough)

## 2. Domain i18n core

- [x] 2.1 `src/domain/i18n/plural-rules.ts`: embedded CLDR cardinal rules table (`fr`: `n === 1 → 'one'`, else `'other'` — documented deviation from CLDR to preserve "0 livres trouvés"); `pluralCategory(locale, n)`; tests incl. a 6-category rule shape
- [x] 2.2 `src/domain/i18n/translate.ts`: `@Injectable()` `Translate` — catalogs (generated imports), `locale` signal locked to `'fr'`, `t(key: CatalogKey, params?)` with plural selection, `{name}` interpolation, fallback active locale → `fr` → raw key; `translate.test.ts` asserting French output, plurals, fallback chain
- [x] 2.3 Register `Translate` in `src/main.ts` providers and in `src/ui/testing/app-test-setup.ts` (real service, `fr` catalog)

## 3. Domain emits keys only

- [x] 3.1 `src/domain/greeting.ts`: return `'greeting.morning' | 'greeting.evening'` keys; update its test to assert keys; home resolves via `Translate`
- [x] 3.2 Audit domain user-visible strings (e.g. `clone-repo.ts` detail): surface them as keys mapped on the UI side (`repo-config.ts`), never as French literals; update affected domain tests to assert keys

## 4. UI extraction — replace every displayed string with `t(...)`

- [x] 4.1 `app.ts` nav items, `navigation-bar`, `home.ts` (greeting line, search button label, sections, counts, "Voir plus", move error)
- [x] 4.2 `search/search.ts` (title, placeholder, hints, empty message, count plurals, accessibility label)
- [x] 4.3 `settings/*` (section titles, labels, placeholders, buttons, sync messages, errors, toasts, version, debug section) + `repo-fields`, `repo-config.ts` error mapping
- [x] 4.4 `pal-year/*` (sections via `pal-status.ts` keys, year picker, back button, add form, edit modal, menus via `pal-menu.ts`, drag/errors) + `pal-item-row`/`pal-meta` if they carry labels
- [x] 4.5 `init`, `username`, `stats/*` (section titles incl. `month.1..12` keys for `MONTH_INITIALS`, year labels), `debug`
- [x] 4.6 Fill `locales/fr.po` with ALL extracted keys (msgstr = the exact current French), run `npm run i18n`, commit `src/domain/i18n/generated/fr.ts`

## 5. Tests

- [x] 5.1 Domain tests assert keys (greeting, menus, repo-config mapping…); `translate.test.ts` asserts French/plurals/fallback; UI component tests keep asserting rendered French (unchanged expectations)
- [x] 5.2 Add a completeness check: no French display literal remains in UI display paths (grep-based test or lint rule scoped to `src/ui` templates/labels)

## 6. Verification

- [x] 6.1 `npm test`, `npm run typecheck` (ngc AOT — catches unknown `CatalogKey`s), `npm run lint` all green; visual smoke on device unchanged

## Workflow follow-up

- After implementation: verify, then archive (new main spec `openspec/specs/i18n/spec.md` created from the delta).
