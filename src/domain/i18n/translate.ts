import { Injectable, inject, signal } from '@angular/core';
import { LocalePort } from '../ports/locale.port.ts';
import { en } from './generated/en.ts';
import { type CatalogKey, fr } from './generated/fr.ts';
import { type PluralCategory, pluralCategory } from './plural-rules.ts';

/**
 * The domain's translation feature (openspec/changes/2026-12-23-i18n-extraction), called by
 * the UI layer; the rest of the domain manages only message keys.
 *
 * - Catalogs are the generated TS modules (scripts/po-to-ts.mjs from locales/*.po); the app
 *   never parses PO at runtime. `fr` is the key source of truth (`CatalogKey`).
 * - `t(key, params)` resolves: plural sub-key when `count` is given → active locale → French
 *   catalog → the raw key. `{name}` placeholders are substituted from `params`.
 * - Phase 1 locks `locale` to 'fr' (signal, ready for a future switcher): nothing changes
 *   visually. The fallback is computed HERE, at runtime — never baked into the generated files.
 */

/** A plural base key: any catalog key that is the prefix of category sub-keys (…​.one, ….other, …). */
export type PluralKey = {
  [K in CatalogKey]: K extends `${infer Base}.${PluralCategory}` ? Base : never;
}[CatalogKey];

/** Any key `t()` accepts: a plain key or a plural base key (used with `{ count }`). */
export type MessageKey = CatalogKey | PluralKey;

/** Interpolation params: `count` also selects the plural form; other names fill `{name}`. */
export interface TranslateParams {
  count?: number;
  [name: string]: string | number | undefined;
}

/** One locale's catalog, as a plain string map (partial for non-fr locales). */
type Catalog = Record<string, string>;

/** The generated catalogs, keyed by locale ('fr' is always present). */
const CATALOGS: Record<string, Catalog> = { fr: fr as Catalog, en: en as Catalog };

/** The app's available languages — the generated catalogs' keys ('fr', 'en'), for the /settings language picker. */
export const APP_LANGUAGES: readonly string[] = Object.keys(CATALOGS);

/**
 * Resolve the app's locale from the phone's language: a French phone → 'fr', ANY other
 * language → 'en' (openspec/changes/2026-12-23-english-locale).
 */
export function localeForDeviceLanguage(languageCode: string): string {
  return languageCode.startsWith('fr') ? 'fr' : 'en';
}

@Injectable()
export class Translate {
  private readonly localePort = inject(LocalePort);

  /** The active locale: the phone's language mapped to fr/en (still a signal, so tests can set it). */
  readonly locale = signal(localeForDeviceLanguage(this.localePort.deviceLanguage()));

  /** Translate `key` in the active locale (plural-aware via `params.count`, `{name}` interpolation, fallback fr → raw key). */
  t(key: MessageKey, params: TranslateParams = {}): string {
    const loc = this.locale();
    const active: Catalog = CATALOGS[loc] ?? {};
    const french: Catalog = CATALOGS.fr;
    // Plural selection only when the base key actually HAS plural sub-keys (a `count` param
    // alone is also a plain interpolation for non-plural keys like "{label}, {count} livres").
    const isPlural = params.count !== undefined && (active[`${key}.other`] !== undefined || french[`${key}.other`] !== undefined);
    const effective = isPlural ? `${key}.${pluralCategory(loc, params.count as number)}` : (key as string);
    const raw = active[effective] ?? french[effective] ?? (isPlural ? (active[`${key}.other`] ?? french[`${key}.other`]) : undefined) ?? effective;
    return raw.replace(/\{(\w+)\}/g, (placeholder, name: string) => (params[name] !== undefined ? String(params[name]) : placeholder));
  }
}
