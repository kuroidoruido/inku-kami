import { Injectable } from '@angular/core';
import { getLocales } from 'expo-localization';
import { LocalePort } from '../domain/ports/locale.port.ts';

/**
 * The phone's locale via expo-localization: the first locale's language code ("fr", "en", …).
 * Falls back to "fr" when the native module is unavailable (the app's source language).
 */
@Injectable()
export class ExpoLocalizationAdapter extends LocalePort {
  override deviceLanguage(): string {
    return getLocales()[0]?.languageCode ?? 'fr';
  }
}
