import { Injectable, inject } from '@angular/core';
import { Translate } from '../i18n/translate.ts';
import { LocalePort } from '../ports/locale.port.ts';
import { LoadHome } from './load-home.ts';
import { effectiveLocale } from './save-language.ts';

/**
 * Applies the language stored in `<root>/config.json`'s `language` field at app startup:
 * reads it through LoadHome and sets `Translate.locale`. With no connection info yet
 * (onboarding), an unreadable config, or a missing/unknown field ('system'), the
 * device-language default already in place is left untouched. Called once, fire-and-forget,
 * from the App shell's constructor.
 */
@Injectable()
export class ApplyStoredLocale {
  private readonly loadHome = inject(LoadHome);
  private readonly i18n = inject(Translate);
  private readonly localePort = inject(LocalePort);

  async run(): Promise<void> {
    const preference = await this.loadHome.language();
    this.i18n.locale.set(effectiveLocale(preference, this.localePort.deviceLanguage()));
  }
}
