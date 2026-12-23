/**
 * Port for the phone's language: `Translate` resolves the app's locale from it instead of
 * hardcoding one, so tests can fix it. The system implementation
 * (infrastructure/locale.adapter.ts) reads expo-localization's `getLocales()`.
 */
export abstract class LocalePort {
  /** The phone's primary language code, e.g. "fr", "en", "de" (BCP-47 language subtag). */
  abstract deviceLanguage(): string;
}
