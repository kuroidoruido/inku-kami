import { Injector } from '@angular/core';
import { expect, test, vi } from 'vitest';
import type { ConnectionInfo } from '../connection.ts';
import { GitError } from '../errors.ts';
import { ConnectionStorePort } from '../ports/connection-store.port.ts';
import { GitPort } from '../ports/git.port.ts';
import { Sync } from './sync.ts';

const INFO: ConnectionInfo = {
  remoteUrl: 'https://github.com/a/b.git',
  branch: 'main',
  rootPath: '',
  repoUsername: 'camille-dev',
  tokenKey: 'inku-kami.github.com.pat',
};

/**
 * A real Sync use case on a scripted fake GitPort + ConnectionStorePort: the pull --rebase
 * algorithm (fetch, resolveRef, merge base, fast-forward, cherry-pick replay) lives in the
 * domain now, so it is tested here against port primitives.
 */
function makeSync(gitOverrides: Record<string, unknown> = {}, storeOverrides: Record<string, unknown> = {}) {
  const git = {
    fetch: vi.fn().mockResolvedValue(undefined),
    resolveRef: vi.fn().mockResolvedValue('L'),
    resolveRefOrNull: vi.fn().mockResolvedValue('R'),
    writeRef: vi.fn().mockResolvedValue(undefined),
    checkout: vi.fn().mockResolvedValue(undefined),
    findMergeBase: vi.fn().mockResolvedValue(['R']),
    log: vi.fn().mockResolvedValue([]),
    cherryPick: vi.fn().mockResolvedValue(undefined),
    push: vi.fn().mockResolvedValue(undefined),
    ...gitOverrides,
  };
  const store = {
    get: vi.fn().mockResolvedValue(INFO),
    getToken: vi.fn().mockResolvedValue('tok'),
    ...storeOverrides,
  };
  const injector = Injector.create({
    providers: [Sync, { provide: GitPort, useValue: git }, { provide: ConnectionStorePort, useValue: store }],
  });
  return { sync: injector.get(Sync), git, store };
}

/** Script where local and remote oids are equal: pull --rebase is a no-op. */
function upToDate(gitOverrides: Record<string, unknown> = {}) {
  return makeSync({
    resolveRef: vi.fn().mockResolvedValue('X'),
    resolveRefOrNull: vi.fn().mockResolvedValue('X'),
    ...gitOverrides,
  });
}

test('sync pulls --rebase then pushes, and reports the pull result', async () => {
  const { sync, git } = upToDate();
  await expect(sync.sync()).resolves.toEqual({ ok: true, result: 'up-to-date' });
  expect(git.fetch).toHaveBeenCalledWith('main', { username: 'camille-dev', password: 'tok' });
  expect(git.push).toHaveBeenCalledWith('main', { username: 'camille-dev', password: 'tok' });
  expect(git.fetch.mock.invocationCallOrder[0]).toBeLessThan(git.push.mock.invocationCallOrder[0]);
  // The remote-tracking ref is (re)written with force: it already exists from the previous push.
  expect(git.writeRef).toHaveBeenCalledWith('refs/remotes/origin/main', 'X', { force: true });
});

test('sync does not push when the pull fails', async () => {
  const { sync, git } = makeSync({ fetch: vi.fn().mockRejectedValue(new GitError('auth', '401')) });
  await expect(sync.sync()).resolves.toEqual({ ok: false, error: 'auth' });
  expect(git.push).not.toHaveBeenCalled();
});

test('sync reports a push failure as auth/network, not the pull result', async () => {
  const auth = upToDate({ push: vi.fn().mockRejectedValue(new GitError('auth', '403')) });
  await expect(auth.sync.sync()).resolves.toEqual({ ok: false, error: 'auth' });
  const network = upToDate({ push: vi.fn().mockRejectedValue(new GitError('network', 'boom')) });
  await expect(network.sync.sync()).resolves.toEqual({ ok: false, error: 'network' });
});

test('sync without a stored connection/token fails as network and touches no primitive', async () => {
  const { sync, git } = makeSync({}, { get: vi.fn().mockResolvedValue(null) });
  await expect(sync.sync()).resolves.toEqual({ ok: false, error: 'network' });
  expect(git.fetch).not.toHaveBeenCalled();
  expect(git.push).not.toHaveBeenCalled();
});

test('pullRebase fast-forwards when the merge base is the local tip', async () => {
  const { sync, git } = makeSync({
    resolveRef: vi.fn().mockResolvedValue('L'),
    resolveRefOrNull: vi.fn().mockResolvedValue('R'),
    findMergeBase: vi.fn().mockResolvedValue(['L']),
  });
  await expect(sync.pullRebase()).resolves.toEqual({ ok: true, result: 'fast-forward' });
  expect(git.writeRef).toHaveBeenCalledWith('refs/heads/main', 'R', { force: true });
  expect(git.checkout).toHaveBeenCalledWith('main');
  expect(git.cherryPick).not.toHaveBeenCalled();
});

test('pullRebase is up-to-date when the merge base is the remote tip (local ahead)', async () => {
  const { sync, git } = makeSync({
    resolveRef: vi.fn().mockResolvedValue('L'),
    resolveRefOrNull: vi.fn().mockResolvedValue('R'),
    findMergeBase: vi.fn().mockResolvedValue(['R']),
  });
  await expect(sync.pullRebase()).resolves.toEqual({ ok: true, result: 'up-to-date' });
  expect(git.writeRef).not.toHaveBeenCalled();
});

test('pullRebase falls back to FETCH_HEAD when the remote-tracking ref is missing', async () => {
  const { sync, git } = makeSync({
    resolveRef: vi.fn().mockImplementation((ref: string) => Promise.resolve(ref === 'refs/heads/main' ? 'L' : 'R')),
    resolveRefOrNull: vi.fn().mockResolvedValue(null),
    findMergeBase: vi.fn().mockResolvedValue(['R']),
  });
  await expect(sync.pullRebase()).resolves.toEqual({ ok: true, result: 'up-to-date' });
  expect(git.resolveRef).toHaveBeenCalledWith('FETCH_HEAD');
});

test('pullRebase replays the local-only commits on the remote tip, oldest first', async () => {
  const { sync, git } = makeSync({
    resolveRef: vi.fn().mockResolvedValue('L'),
    resolveRefOrNull: vi.fn().mockResolvedValue('R'),
    findMergeBase: vi.fn().mockResolvedValue(['B']),
    log: vi.fn().mockImplementation((ref: string) =>
      Promise.resolve(
        ref === 'R'
          ? [
              { oid: 'R', committedAt: 0, message: '' },
              { oid: 'B', committedAt: 0, message: '' },
            ]
          : [
              { oid: 'L1', committedAt: 0, message: '' },
              { oid: 'L2', committedAt: 0, message: '' },
              { oid: 'B', committedAt: 0, message: '' },
            ],
      ),
    ),
  });
  await expect(sync.pullRebase()).resolves.toEqual({ ok: true, result: 'rebased' });
  // branch moved to the remote tip and checked out before the replay
  expect(git.writeRef).toHaveBeenCalledWith('refs/heads/main', 'R', { force: true });
  expect(git.writeRef.mock.invocationCallOrder[0]).toBeLessThan(git.cherryPick.mock.invocationCallOrder[0]);
  // local-only commits, oldest first: L2 was committed before L1
  expect(git.cherryPick.mock.calls).toEqual([['L2'], ['L1']]);
});

test('pullRebase reports a cherry-pick conflict as conflict', async () => {
  const { sync } = makeSync({
    resolveRef: vi.fn().mockResolvedValue('L'),
    resolveRefOrNull: vi.fn().mockResolvedValue('R'),
    findMergeBase: vi.fn().mockResolvedValue(['B']),
    log: vi
      .fn()
      .mockImplementation((ref: string) =>
        Promise.resolve(ref === 'R' ? [{ oid: 'R', committedAt: 0, message: '' }] : [{ oid: 'L1', committedAt: 0, message: '' }]),
      ),
    cherryPick: vi.fn().mockRejectedValue(new GitError('conflict', 'CONFLICT (content): automatic merge failed')),
  });
  await expect(sync.pullRebase()).resolves.toEqual({ ok: false, error: 'conflict' });
});
