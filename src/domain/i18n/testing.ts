import { Injector } from '@angular/core';
import { LocalePort } from '../ports/locale.port.ts';
import { Translate } from './translate.ts';

/**
 * A real `Translate` over a fixed device language, for tests (domain tests cannot use the UI
 * test setup in src/ui/testing). Default 'fr', pass 'en' to test the English catalog.
 */
export function makeTranslate(deviceLanguage = 'fr'): Translate {
  return Injector.create({
    providers: [Translate, { provide: LocalePort, useValue: { deviceLanguage: () => deviceLanguage } }],
  }).get(Translate);
}
