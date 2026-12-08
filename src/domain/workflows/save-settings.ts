import { Injectable, inject } from '@angular/core';
import { type ConnectionInfo, tokenKeyFor } from '../connection.ts';
import type { CloneFailure, InitError } from '../errors.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { CloneRepo } from './clone-repo.ts';
import { InitUsername } from './init-username.ts';

/** The settings form's values, already normalized (https URL, root path without slashes). */
export interface SaveSettingsRequest {
  readonly username: string;
  readonly remoteUrl: string;
  readonly repoUsername: string;
  readonly token: string;
  readonly rootPath: string;
}

export type SaveSettingsOutcome =
  | { readonly ok: true; readonly reCloned: boolean }
  | { readonly ok: false; readonly stage: 'clone'; readonly failure: CloneFailure }
  | { readonly ok: false; readonly stage: 'init'; readonly error: InitError };

/**
 * The settings save rule (was in ui/settings.ts): when the repo info (URL, forge login,
 * token, root path) changed, the repo is reloaded — re-clone from the new remote, then store
 * the new connection entry (the stored entry is read at save time, not from a prefilled
 * form, so an unchanged repo never re-clones). Otherwise only the display name is written
 * via {@link InitUsername} (commit → pull --rebase → push).
 */
@Injectable()
export class SaveSettings {
  private readonly store = inject(ConnectionStorePort);
  private readonly cloneRepo = inject(CloneRepo);
  private readonly initUsername = inject(InitUsername);

  async run(req: SaveSettingsRequest): Promise<SaveSettingsOutcome> {
    const current = await this.store.get();
    const storedToken = await this.store.getToken();
    const repoChanged =
      !current ||
      current.remoteUrl !== req.remoteUrl ||
      current.repoUsername !== req.repoUsername ||
      current.rootPath !== req.rootPath ||
      storedToken !== req.token;

    if (repoChanged) {
      const outcome = await this.cloneRepo.run({
        remoteUrl: req.remoteUrl,
        repoUsername: req.repoUsername,
        token: req.token,
      });
      if (!outcome.ok) return { ok: false, stage: 'clone', failure: outcome };
      const info: ConnectionInfo = {
        remoteUrl: req.remoteUrl,
        branch: outcome.branch,
        rootPath: req.rootPath,
        repoUsername: req.repoUsername,
        tokenKey: tokenKeyFor(req.remoteUrl),
      };
      await this.store.save(info, req.token);
      return { ok: true, reCloned: true };
    }

    const outcome = await this.initUsername.run(req.username.trim());
    if (!outcome.ok) return { ok: false, stage: 'init', error: outcome.error };
    return { ok: true, reCloned: false };
  }
}
