# Design

## Locale resolution

```
expo-localization getLocales()[0].languageCode   ("fr", "en", "de", …)
        │
        ▼
LocalePort.deviceLanguage(): string               (src/domain/ports/locale.port.ts — pure domain)
        │  wired in main.ts
        ▼
ExpoLocalizationAdapter                           (src/infrastructure/, like ClockPort → SystemClockAdapter)
        │  injected into
        ▼
Translate: locale = signal(startsWith('fr') ? 'fr' : 'en')
```

- Mapping rule (user decision): phone in French → `fr`; ANY other phone language → `en`. No per-language catalogs beyond fr/en yet.
- `Translate.locale` stays a `signal` (initialized from the port at construction), so tests can still set it explicitly and the existing fallback test keeps working.
- Lookup chain is unchanged and computed at runtime by `Translate.t()`: active locale → `fr` → raw key. With `en` active, a key missing in `en.ts` falls back to French.

## English catalog

- `locales/en.po`: all 160 keys with English `msgstr`; header `Plural-Forms: nplurals=2; plural=(n != 1);`. Notable translations: `home.greeting` = `"{greeting}, {name}!"` (no space before "!" in English), `nav.settings` = "Settings", `home.section.readingCount` = "Reading, {count} books", `stats.counts.read` = "finished books", month initials unchanged (J F M A M J J A S O N D), technical placeholders unchanged (`ghp_…`, URL example).
- `npm run i18n` generates `src/domain/i18n/generated/en.ts` typed `Partial<Record<CatalogKey, string>>` — a missing/extra English key fails typecheck (fallback still covers it at runtime).
- The `en` plural rule (`n === 1 → 'one'`) is already in `PLURAL_RULES`.

## Tests

- `app-test-setup.ts`: fake `LocalePort` with `deviceLanguage: () => 'fr'` (overridable) — the existing 235 UI tests keep asserting French, unchanged.
- New: `translate.test.ts` cases for the fr/en mapping (`'fr'` → fr, `'fr-FR'` → fr, `'en'`/`'de'` → en); a UI smoke test rendering with `en` asserting English strings (nav "Settings", search "1 book found" / "0 books found", greeting "Hello, Camille!").

## Alternatives considered

- Manual language picker in /settings: deferred (out of scope for now); the `locale` signal is ready for it later.
- Strict per-language mapping with fr fallback for unknown languages: rejected per user decision — non-French phones get English directly.
- `Intl.PluralRules` for `en`: unnecessary, the embedded rule table already covers `en`.
