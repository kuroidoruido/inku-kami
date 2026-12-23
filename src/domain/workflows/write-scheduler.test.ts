import { Injector } from '@angular/core';
import { afterEach, expect, test, vi } from 'vitest';
import { RefreshPort } from '../ports/refresh.port.ts';
import { CommitAndSync } from './commit-and-sync.ts';
import { Sync } from './sync.ts';
import { WriteScheduler } from './write-scheduler.ts';

function make() {
  const commitAndSync = {
    commitOnly: vi.fn().mockResolvedValue({ ok: true, committed: true }),
    run: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }),
  };
  const sync = { sync: vi.fn().mockResolvedValue({ ok: true, result: 'up-to-date' }) };
  const refresh = { notify: vi.fn() };
  const injector = Injector.create({
    providers: [
      WriteScheduler,
      { provide: CommitAndSync, useValue: commitAndSync },
      { provide: Sync, useValue: sync },
      { provide: RefreshPort, useValue: refresh },
    ],
  });
  return { scheduler: injector.get(WriteScheduler), commitAndSync, sync, refresh };
}

afterEach(() => vi.useRealTimers());

test('record debounces the commit by 20 s: one commit per burst, message = one line per action, then the push is debounced 1 min', async () => {
  vi.useFakeTimers();
  const { scheduler, commitAndSync, sync } = make();
  scheduler.record('2026 - add Sandman Tome 1');
  scheduler.record('2026 - move Sandman Tome 1 to reading');
  vi.advanceTimersByTime(19_000);
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled(); // still debounced
  vi.advanceTimersByTime(2_000); // 21s after the last record
  await vi.advanceTimersByTimeAsync(0);
  expect(commitAndSync.commitOnly).toHaveBeenCalledWith('2026 - add Sandman Tome 1\n2026 - move Sandman Tome 1 to reading');
  expect(sync.sync).not.toHaveBeenCalled(); // push not yet
  vi.advanceTimersByTime(59_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).not.toHaveBeenCalled();
  vi.advanceTimersByTime(2_000); // 61s after the commit
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).toHaveBeenCalledTimes(1);
});

test('a new action resets the commit debounce', async () => {
  vi.useFakeTimers();
  const { scheduler, commitAndSync } = make();
  scheduler.record('2026 - add A');
  vi.advanceTimersByTime(15_000);
  scheduler.record('2026 - add B'); // resets the 20 s debounce
  vi.advanceTimersByTime(15_000);
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled();
  vi.advanceTimersByTime(6_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(commitAndSync.commitOnly).toHaveBeenCalledWith('2026 - add A\n2026 - add B');
});

test('flush commits NOW (debounce ignored) with all pending messages, then pushes once via run()', async () => {
  vi.useFakeTimers();
  const { scheduler, commitAndSync, sync, refresh } = make();
  scheduler.record('2026 - add A');
  scheduler.record('2026 - reorder A');
  const outcome = await scheduler.flush();
  expect(outcome).toEqual({ ok: true, committed: true, result: 'up-to-date' });
  expect(commitAndSync.run).toHaveBeenCalledWith('2026 - add A\n2026 - reorder A');
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled();
  expect(sync.sync).not.toHaveBeenCalled(); // push went through run(), not the debounced timer
  expect(refresh.notify).toHaveBeenCalledTimes(1); // the pull inside may have brought changes
  vi.advanceTimersByTime(10 * 60_000); // no pending timers left
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).not.toHaveBeenCalled();
});

test('flush with nothing pending commits NOTHING (never a default chore message) and only pull --rebase + push', async () => {
  const { scheduler, commitAndSync, sync, refresh } = make();
  const outcome = await scheduler.flush();
  expect(outcome).toEqual({ ok: true, committed: false, result: 'up-to-date' });
  expect(commitAndSync.run).not.toHaveBeenCalled();
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled();
  expect(sync.sync).toHaveBeenCalledTimes(1); // pull --rebase + push only
  expect(refresh.notify).toHaveBeenCalledTimes(1); // the pull may have brought third-party changes
});

test('the debounced push notifies the refresh after a successful pull; a failure does not', async () => {
  vi.useFakeTimers();
  const { scheduler, sync, refresh } = make();
  scheduler.record('2026 - add A');
  vi.advanceTimersByTime(21_000); // commit fires
  await vi.advanceTimersByTimeAsync(0);
  vi.advanceTimersByTime(61_000); // push fires
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).toHaveBeenCalledTimes(1);
  expect(refresh.notify).toHaveBeenCalledTimes(1);
  sync.sync.mockResolvedValue({ ok: false, error: 'network' });
  scheduler.record('2026 - add B');
  vi.advanceTimersByTime(61_000);
  await vi.advanceTimersByTimeAsync(0);
  vi.advanceTimersByTime(181_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh.notify).toHaveBeenCalledTimes(1); // still 1: the failed pull notifies nothing
});

test('flush reports a sync failure as such when nothing is pending, and notifies nothing', async () => {
  const { scheduler, sync, refresh } = make();
  sync.sync.mockResolvedValue({ ok: false, error: 'network' });
  await expect(scheduler.flush()).resolves.toEqual({ ok: false, error: 'network' });
  expect(refresh.notify).not.toHaveBeenCalled();
});

test('exposes the debounce deadlines: commitDueAt after record, pushDueAt after the commit, both null after flush', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  const { scheduler } = make();
  expect(scheduler.commitDueAt()).toBeNull();
  expect(scheduler.pushDueAt()).toBeNull();
  scheduler.record('2026 - add A');
  expect(scheduler.commitDueAt()).toBe(1_000_000 + 20_000);
  expect(scheduler.pushDueAt()).toBeNull();
  vi.advanceTimersByTime(21_000); // commit fires
  await vi.advanceTimersByTimeAsync(0);
  expect(scheduler.commitDueAt()).toBeNull();
  expect(scheduler.pushDueAt()).toBe(1_021_000 + 60_000);
  vi.advanceTimersByTime(61_000); // push fires
  await vi.advanceTimersByTimeAsync(0);
  expect(scheduler.pushDueAt()).toBeNull();
  scheduler.record('2026 - add B');
  expect(scheduler.commitDueAt()).toBe(1_082_000 + 20_000);
  await scheduler.flush(); // clears both deadlines: no stale countdown
  expect(scheduler.commitDueAt()).toBeNull();
  expect(scheduler.pushDueAt()).toBeNull();
});
