import { Injectable, inject, signal } from '@angular/core';
import { RefreshPort } from '../domain/ports/refresh.port.ts';
import { LoadHome, type PalData } from '../domain/workflows/load-home.ts';

/**
 * The PAL data shown by the home, as a signal, so a write refreshes it WITHOUT relaunching or
 * re-navigating: the native stack keeps the screens alive, so their resolved `pal` input goes
 * stale after any change. Null until the first load outside a route resolve — the resolved
 * input is the initial value, this store is the refresh channel: every successful write
 * (RefreshPort.notify from the domain use cases) and every pull (sync paths) reloads it, and
 * each mounted view subscribes to it (currentPal with a non-null store, stats likewise).
 */
@Injectable()
export class PalDataStore extends RefreshPort {
  private readonly loadHome = inject(LoadHome);

  /** The latest PAL data loaded after a write or a pull; null until then. */
  readonly data = signal<PalData | null>(null);

  /** Reload the current PAL year (LoadHome) into {@link data}. */
  async load(): Promise<void> {
    this.data.set(await this.loadHome.pal());
  }

  /** RefreshPort: the domain signals a successful write or pull — reload the shared data. */
  override notify(): void {
    void this.load();
  }
}
