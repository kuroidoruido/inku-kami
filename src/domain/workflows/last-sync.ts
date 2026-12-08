import { Injectable, inject } from '@angular/core';
import { logError } from '../logger.ts';
import { GitPort } from '../ports/git.port.ts';

/**
 * The committer date of HEAD's newest commit — what the Settings screen shows under the Sync
 * button as "Dernier sync". Null when the repo has no commit yet (or the read fails, e.g. a
 * fresh clone that never pushed): the UI then shows nothing rather than a bogus date.
 */
@Injectable()
export class LastSync {
  private readonly git = inject(GitPort);

  async at(): Promise<Date | null> {
    try {
      const commits = await this.git.log('HEAD');
      const newest = commits[0];
      return newest ? new Date(newest.committedAt) : null;
    } catch (err) {
      logError('git.lastSync', err);
      return null;
    }
  }
}
