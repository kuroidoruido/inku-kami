import { Injectable, inject, signal } from '@angular/core';
import { LoadHome, type PalData } from '../domain/workflows/load-home.ts';

/**
 * The PAL data shown by the home, as a signal, so a sync refreshes it WITHOUT relaunching or
 * re-navigating: the native stack keeps /home alive, so its resolved `pal` input goes stale
 * after a pull brings new files. Null until the first load outside a route resolve — the
 * resolved input is the initial value, this store is the refresh channel (Sync button,
 * app going to the background).
 */
@Injectable()
export class PalDataStore {
  private readonly loadHome = inject(LoadHome);

  /** The latest PAL data loaded after a sync; null until then. */
  readonly data = signal<PalData | null>(null);

  /** Reload the current PAL year (LoadHome) into {@link data}. */
  async load(): Promise<void> {
    this.data.set(await this.loadHome.pal());
  }
}
