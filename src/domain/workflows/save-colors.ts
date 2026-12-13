import { Injectable, inject } from '@angular/core';
import { colorCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { WriteScheduler } from './write-scheduler.ts';

/** The color groups of the "Couleurs" section (/settings): book types, sources, bought states, languages. */
export const COLOR_GROUPS = ['type', 'source', 'bought-state', 'language'] as const;

export type ColorGroup = (typeof COLOR_GROUPS)[number];

/** One "Couleurs" line: an entry name and its color (null = the grey circle, not saved). */
export interface ColorEntry {
  readonly name: string;
  readonly color: string | null;
}

/**
 * The "Couleurs" section of /settings, saved by the general "Enregistrer" button: write
 * `<root>/config.json`'s `colors` map (`{ "colors": { "type": { "roman": "#FF0000" } } }`,
 * per group; entries with no color omitted), then RECORD one pending change per changed
 * entry — "color - update <group> <name>" — on the WriteScheduler (debounced commit,
 * local-first). A read/write failure of config.json is `io`.
 */
@Injectable()
export class SaveColors {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);
  private readonly refresh = inject(RefreshPort);

  async run(groups: Partial<Record<ColorGroup, readonly ColorEntry[]>>): Promise<WriteOutcome> {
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
      const colors = config.colors && typeof config.colors === 'object' ? { ...(config.colors as Record<string, unknown>) } : {};
      for (const group of COLOR_GROUPS) {
        const entries = groups[group];
        if (!entries) continue;
        const old = (colors[group] && typeof colors[group] === 'object' ? colors[group] : {}) as Record<string, unknown>;
        const next: Record<string, string> = {};
        for (const e of entries) {
          const name = e.name.trim();
          if (name && e.color) next[name] = e.color;
        }
        // One pending message per entry whose color changed (set, changed, or removed).
        for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
          const before = typeof old[key] === 'string' ? old[key] : undefined;
          if (before !== next[key]) this.scheduler.record(colorCommitMessage(group, key));
        }
        if (Object.keys(next).length > 0) colors[group] = next;
        else delete colors[group];
      }
      if (Object.keys(colors).length > 0) config.colors = colors;
      else delete config.colors;
      await this.git.writeWorkFile(configRel, JSON.stringify(config, null, 2));
      logInfo('pal.saveColors', 'saved', { colors });
      this.refresh.notify();
      return { ok: true };
    } catch (err) {
      logError('pal.saveColors', err, { rootPath: info.rootPath });
      return { ok: false, error: 'io' };
    }
  }
}
