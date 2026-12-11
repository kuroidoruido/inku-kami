import { effect, type Signal, signal, type WritableSignal } from '@angular/core';
import type { PalData } from '../domain/workflows/load-home.ts';
import type { PalDataStore } from './pal-data.ts';

/**
 * The PAL data a screen shows: starts as the resolved `pal` input, then — when a `store` is
 * given — follows the PalDataStore reloads (a sync keeps the home alive in the native stack, so
 * its resolved input alone would go stale). `onInit` runs once with the initial PAL (the /pal
 * screen sets its default collapsed sections from it). The returned signal stays writable:
 * screens set it themselves for optimistic updates and year changes.
 */
export function currentPal(pal: Signal<PalData>, store: PalDataStore | null = null, onInit?: (pal: PalData) => void): WritableSignal<PalData | null> {
  const current = signal<PalData | null>(null);
  effect(() => {
    if (!current()) {
      const initial = pal();
      current.set(initial);
      onInit?.(initial);
    }
  });
  if (store) {
    effect(() => {
      const data = store.data();
      if (data) current.set(data);
    });
  }
  return current;
}
