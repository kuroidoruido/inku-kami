# Design

## Current state

- `/settings` (`src/ui/settings/settings.ts`) stacks sections: Profil (inline), Implicite tags (`implicit-tags-section.ts`), Couleurs (`color-section.ts`), Dépôt, À propos de — each separated by `<app-divider>`, all inside one `<scroll-view>`, with the sticky "Enregistrer" button in the header calling `onSave()`.
- Section components own their state as a two-way `model()` signal; the parent reads it in `onSave()` and calls a domain use case (`SaveImplicitTags`, `SaveColors`).
- `SaveColors` (`src/domain/workflows/save-colors.ts`) is the template for a config.json write: read `<root>/config.json` via `GitPort.readWorkFile`, merge the field, `writeWorkFile`, record one pending commit message per change on the `WriteScheduler`, `refresh.notify()`.
- `Translate` (`src/domain/i18n/translate.ts`) holds `locale = signal(localeForDeviceLanguage(localePort.deviceLanguage()))` — a zoneless signal, so setting it re-renders every translated string immediately. No restart needed.
- `LoadHome.readConfig()` (private) already parses `<root>/config.json`; `colors()` and `implicitTags()` are thin readers over it.
- Modals: `pal-menu.ts` (`app-item-menu`) is the pattern — `<modal [visible] transparent animationType="fade">` + backdrop pressable + card with pressable rows.

## Change

### 1. Domain

- **`LanguagePreference` type** (in `save-language.ts`): `'system' | 'fr' | 'en'`.
- **`SaveLanguage` use case** (`src/domain/workflows/save-language.ts`), pattern of `SaveColors`:
  1. read config.json, compare `config.language` (absent = `'system'`) with the new value;
  2. if changed: write the field (`"language": "<value>"`, always stored explicitly, even `"system"`), record pending message `languageCommitMessage(rootPath)` = `chore(inku-kami): update language` (or `chore(<rootPath>): update language` in a subfolder — same rule as `updateUsernameCommitMessage`), `writeWorkFile`, `refresh.notify()`;
  3. always: apply the effective locale to `Translate.locale` — `'system'` → `localeForDeviceLanguage(deviceLanguage())`, else the chosen code. This is what makes the switch immediate, without restart.
  - Failure to read/write config.json → `{ ok: false, error: 'io' }` like the other saves.
- **`ApplyStoredLocale` use case** (`src/domain/workflows/apply-stored-locale.ts`), called once at app start (fire-and-forget from `App`'s constructor, like the settings prefill IIFE): reads `language` from config.json through the same reader (exposed as `LoadHome.language()`), sets `Translate.locale` accordingly. Absent field, unreadable config, or no connection (onboarding) → leave the device-language default untouched.
- **`LoadHome.language()`**: public reader over the existing private `readConfig()`: returns `'system'` when the field is absent or not one of the known values.
- **`commit-message.ts`**: add `languageCommitMessage(rootPath)` next to `updateUsernameCommitMessage`.

### 2. UI

- **`GeneralSectionComponent`** (`src/ui/settings/general-section.ts`), pattern of `ImplicitTagsSectionComponent`:
  - template: section title `t('settings.general.title')`, one row: label `t('settings.general.language')` + a pressable showing the current option's label;
  - two-way `language = model<LanguagePreference>('system')`, prefilled from `LoadHome.language()` (async IIFE, like `prefillTags`);
  - tapping the row opens a `<modal>` (pattern of `app-item-menu`: backdrop + card) listing options in fixed order: System first (`t('settings.general.system')`), then the available app languages sorted alphabetically by native name — `English`, `Français` — each rendered as a plain (never translated) string, with a check mark on the active one; picking one sets the model and closes the modal; backdrop tap / requestClose closes without changing.
  - The available languages are derived from the generated catalogs' keys (`Object.keys(catalogs)` minus nothing — `fr`, `en`), each mapped to a fixed native name (`fr → "Français"`, `en → "English"`) via a small constant map in the component; a catalog without a native name is skipped.
- **`settings.ts`**: insert `<app-divider />` + `<app-general-section [(language)]="language" />` right after the Profil section; add `protected readonly language = signal<LanguagePreference>('system')`; in `onSave()`, after the other saves, call `saveLanguage.run(this.language())` and surface `settings.saveLanguageError` on failure (new key).
- **`App`** (`src/ui/app.ts`): inject `ApplyStoredLocale`, call it once in a field initializer (fire-and-forget promise), so the stored language applies at startup.

### 3. i18n

- New keys in `locales/fr.po` and `locales/en.po`: `settings.general.title` (Générale/General), `settings.general.language` (Langue/Language), `settings.general.system` (Système/System), `settings.saveLanguageError`. Then `npm run i18n` regenerates the catalogs (biome-ignored).
- Option labels "English"/"Français" are NOT catalog keys (user requirement: never translated).

### 4. Wiring & tests

- Register `SaveLanguage` and `ApplyStoredLocale` in `src/main.ts` providers; fakes/stubs in `src/ui/testing/app-test-setup.ts` (language defaults to `'system'`).
- `docs/file-format.md`: document the optional `language` field of `config.json` (`"system" | "fr" | "en"`, absent = system) and the commit message `chore(inku-kami): update language`.
- Tests: `save-language.test.ts` (writes field, records pending message only on change, applies locale, io failure), `apply-stored-locale.test.ts` (applies stored value, system/absent/ no-connection fallbacks), UI tests in `settings.test.ts` (section rendered after Profil, modal opens with Système first then English/Français, picking + save applies and persists, en-locale render of the section title).

## Alternatives considered

- **Persist in expo-secure-store** (like the debug flag): rejected by the owner — the language must live in the repo's config.json so it is committed and synced.
- **Restart the app to apply the language**: unnecessary — `Translate.locale` is a zoneless signal; setting it re-renders everything live.
- **Native picker component**: ng-native has no select/dropdown element; the modal-list pattern (`app-item-menu`) is the established in-app equivalent and is testable in Node.
- **`[contextMenu]` long-press menu**: opens on long press at the press point, not on a plain tap — wrong interaction for a settings row. Rejected.

## Notes

- Consequence of storing in config.json (owner-accepted): the preference is pushed to the repo and will apply on the user's other devices at the next sync/pull.
- "System" stored explicitly as `"system"` keeps config.json self-documenting; absent field is treated as system for backward compatibility with existing repos.
