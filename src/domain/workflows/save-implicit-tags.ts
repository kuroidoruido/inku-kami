import { Injectable, inject } from '@angular/core';
import { implicitTagCommitMessage } from '../commit-message.ts';
import type { WriteOutcome } from '../errors.ts';
import { logError, logInfo } from '../logger.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { RefreshPort } from '../ports/refresh.port.ts';
import { WriteScheduler } from './write-scheduler.ts';

/** The implicit tags the app manages (the "Implicite tags" section of /settings). */
export const IMPLICIT_TAG_KEYS = ['source', 'bought-state', 'language'] as const;

export type ImplicitTagKey = (typeof IMPLICIT_TAG_KEYS)[number];

/** One tag's state in the settings form: the checkbox, and the value when checked. */
export interface ImplicitTagState {
  readonly enabled: boolean;
  readonly value: string;
}

export type ImplicitTagsInput = Record<ImplicitTagKey, ImplicitTagState>;

/**
 * The "Implicite tags" section of /settings, saved by the general "Enregistrer" button: write
 * `<root>/config.json`'s `implicitTags` (a checked tag with a value sets the entry, an
 * unchecked or empty one removes it), then RECORD one pending change per changed tag —
 * "implicit tag - update <tag>" — on the WriteScheduler (debounced commit, local-first).
 * A read/write failure of config.json is `io`.
 */
@Injectable()
export class SaveImplicitTags {
  private readonly git = inject(GitPort);
  private readonly store = inject(ConnectionStorePort);
  private readonly scheduler = inject(WriteScheduler);
  private readonly refresh = inject(RefreshPort);

  async run(input: ImplicitTagsInput): Promise<WriteOutcome> {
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
      const old = (config.implicitTags && typeof config.implicitTags === 'object' ? config.implicitTags : {}) as Record<string, unknown>;
      const next: Record<string, string> = {};
      for (const key of IMPLICIT_TAG_KEYS) {
        const value = input[key].enabled ? input[key].value.trim() : '';
        if (value) next[key] = value;
      }
      // One pending message per tag whose implicit value changed (set, changed, or removed).
      for (const key of IMPLICIT_TAG_KEYS) {
        const before = typeof old[key] === 'string' ? old[key] : undefined;
        if (before !== next[key]) this.scheduler.record(implicitTagCommitMessage(key));
      }
      if (Object.keys(next).length > 0) config.implicitTags = next;
      else delete config.implicitTags;
      await this.git.writeWorkFile(configRel, JSON.stringify(config, null, 2));
      logInfo('pal.saveImplicitTags', 'saved', { implicitTags: next });
      this.refresh.notify();
      return { ok: true };
    } catch (err) {
      logError('pal.saveImplicitTags', err, { rootPath: info.rootPath });
      return { ok: false, error: 'io' };
    }
  }
}
