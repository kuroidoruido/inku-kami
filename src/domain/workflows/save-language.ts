import { Injectable, inject } from '@angular/core';
import { languageCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import { localeForDeviceLanguage, Translate } from '../i18n/translate.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { LocalePort } from '../ports/locale.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { WriteScheduler } from './write-scheduler.ts';

/** The app-language choice of the /settings "General" section, stored in config.json. */
export type LanguagePreference = 'system' | 'fr' | 'en';

/** Resolve the effective locale of a preference: 'system' → the phone's language rule. */
export function effectiveLocale(preference: LanguagePreference, deviceLanguage: string): string {
  return preference === 'system' ? localeForDeviceLanguage(deviceLanguage) : preference;
}

/**
 * The "General" section's language picker of /settings, saved by the general "Enregistrer"
 * button: write `<root>/config.json`'s `language` field (`"system" | "fr" | "en"`, always stored
 * explicitly) — recording one pending commit line `chore(…): update language` when the value
 * changed — then switch `Translate.locale` AT ONCE, so the whole UI re-renders in the new
 * language without restarting the app (the locale is a zoneless signal). A read/write failure
 * of config.json is `io`.
 */
@Injectable()
export class SaveLanguage {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);
  private readonly refresh = inject(RefreshPort);
  private readonly i18n = inject(Translate);
  private readonly localePort = inject(LocalePort);

  async run(language: LanguagePreference): Promise<WriteOutcome> {
    const info = await this.store.get();
    if (!info) return { ok: false, error: 'io' };
    const configRel = info.rootPath ? `${info.rootPath}/config.json` : 'config.json';
    try {
      const raw = await this.git.readWorkFile(configRel);
      let config: Record<string, unknown> = {};
      if (raw) {
        try {
          config = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          config = {};
        }
      }
      const previous: LanguagePreference = config.language === 'fr' || config.language === 'en' || config.language === 'system' ? config.language : 'system';
      if (previous !== language) {
        config.language = language;
        this.scheduler.record(languageCommitMessage(info.rootPath));
        await this.git.writeWorkFile(configRel, JSON.stringify(config, null, 2));
        logInfo('pal.saveLanguage', 'saved', { language });
        this.refresh.notify();
      }
      // Apply the choice even when unchanged, so a save always ends in the wanted locale.
      this.i18n.locale.set(effectiveLocale(language, this.localePort.deviceLanguage()));
      return { ok: true };
    } catch (err) {
      logError('pal.saveLanguage', err, { rootPath: info.rootPath });
      return { ok: false, error: 'io' };
    }
  }
}
