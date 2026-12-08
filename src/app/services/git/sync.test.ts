import { expect, test } from 'vitest';
import {
  CloneOutcome,
  CloneRequest,
  GitService,
  InitOutcome,
  PullRebaseOutcome,
  PushOutcome,
  SyncNowOutcome,
} from '../git.service.ts';

/** Minimal concrete GitService recording the order of pull/push calls. */
function fakeGit(pull: PullRebaseOutcome, push: PushOutcome) {
  const calls: string[] = [];
  class Fake extends GitService {
    override async clone(_req: CloneRequest): Promise<CloneOutcome> {
      throw new Error('unused');
    }
    override async rootPathExists(_rootPath: string): Promise<boolean> {
      return true;
    }
    override async readUsername(): Promise<string | null> {
      return null;
    }
    override async readPal(_year: number): Promise<string | null> {
      return null;
    }
    override async readImplicitTags(): Promise<Record<string, string>> {
      return {};
    }
    override async pullRebase(): Promise<PullRebaseOutcome> {
      calls.push('pull');
      return pull;
    }
    override async push(): Promise<PushOutcome> {
      calls.push('push');
      return push;
    }
    override async commitAndSync(): Promise<SyncNowOutcome> {
      return { ok: true, committed: false, result: 'up-to-date' };
    }
    override async initUsername(_username: string): Promise<InitOutcome> {
      return { ok: true };
    }
  }
  return { git: new Fake(), calls };
}

test('sync pulls --rebase then pushes, and reports the pull result', async () => {
  const { git, calls } = fakeGit({ ok: true, result: 'rebased' }, { ok: true });
  await expect(git.sync()).resolves.toEqual({ ok: true, result: 'rebased' });
  expect(calls).toEqual(['pull', 'push']);
});

test('sync does not push when the pull fails', async () => {
  const { git, calls } = fakeGit({ ok: false, error: 'conflict' }, { ok: true });
  await expect(git.sync()).resolves.toEqual({ ok: false, error: 'conflict' });
  expect(calls).toEqual(['pull']);
});

test('sync reports a push failure as auth/network, not the pull result', async () => {
  const { git, calls } = fakeGit({ ok: true, result: 'up-to-date' }, { ok: false, error: 'auth' });
  await expect(git.sync()).resolves.toEqual({ ok: false, error: 'auth' });
  expect(calls).toEqual(['pull', 'push']);
});
