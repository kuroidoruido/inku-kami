import { Injector } from '@angular/core';
import { afterEach, expect, test, vi } from 'vitest';
import { CommitAndSync } from './commit-and-sync.ts';
import { Sync } from './sync.ts';
import { WriteScheduler } from './write-scheduler.ts';

function make() {
  const commitAndSync = {
    commitOnly: vi.fn().mockResolvedValue({ ok: true, committed: true }),
    run: vi.fn().mockResolvedValue({ ok: true, committed: true, result: 'up-to-date' }),
  };
  const sync = { sync: vi.fn().mockResolvedValue({ ok: true, result: 'up-to-date' }) };
  const injector = Injector.create({
    providers: [
      WriteScheduler,
      { provide: CommitAndSync, useValue: commitAndSync },
      { provide: Sync, useValue: sync },
    ],
  });
  return { scheduler: injector.get(WriteScheduler), commitAndSync, sync };
}

afterEach(() => vi.useRealTimers());

test('record debounces the commit by 1 min: one commit per burst, message = one line per action, then the push is debounced 3 min', async () => {
  vi.useFakeTimers();
  const { scheduler, commitAndSync, sync } = make();
  scheduler.record('2026 - add Sandman Tome 1');
  scheduler.record('2026 - move Sandman Tome 1 to reading');
  vi.advanceTimersByTime(59_000);
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled(); // still debounced
  vi.advanceTimersByTime(2_000); // 61s after the last record
  await vi.advanceTimersByTimeAsync(0);
  expect(commitAndSync.commitOnly).toHaveBeenCalledWith('2026 - add Sandman Tome 1\n2026 - move Sandman Tome 1 to reading');
  expect(sync.sync).not.toHaveBeenCalled(); // push not yet
  vi.advanceTimersByTime(179_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).not.toHaveBeenCalled();
  vi.advanceTimersByTime(2_000); // 181s after the commit
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).toHaveBeenCalledTimes(1);
});

test('a new action resets the commit debounce', async () => {
  vi.useFakeTimers();
  const { scheduler, commitAndSync } = make();
  scheduler.record('2026 - add A');
  vi.advanceTimersByTime(50_000);
  scheduler.record('2026 - add B'); // resets the 1 min debounce
  vi.advanceTimersByTime(50_000);
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled();
  vi.advanceTimersByTime(11_000);
  await vi.advanceTimersByTimeAsync(0);
  expect(commitAndSync.commitOnly).toHaveBeenCalledWith('2026 - add A\n2026 - add B');
});

test('flush commits NOW (debounce ignored) with all pending messages, then pushes once via run()', async () => {
  vi.useFakeTimers();
  const { scheduler, commitAndSync, sync } = make();
  scheduler.record('2026 - add A');
  scheduler.record('2026 - reorder A');
  const outcome = await scheduler.flush();
  expect(outcome).toEqual({ ok: true, committed: true, result: 'up-to-date' });
  expect(commitAndSync.run).toHaveBeenCalledWith('2026 - add A\n2026 - reorder A');
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled();
  expect(sync.sync).not.toHaveBeenCalled(); // push went through run(), not the debounced timer
  vi.advanceTimersByTime(10 * 60_000); // no pending timers left
  await vi.advanceTimersByTimeAsync(0);
  expect(sync.sync).not.toHaveBeenCalled();
});

test('flush with nothing pending commits NOTHING (never a default chore message) and only pull --rebase + push', async () => {
  const { scheduler, commitAndSync, sync } = make();
  const outcome = await scheduler.flush();
  expect(outcome).toEqual({ ok: true, committed: false, result: 'up-to-date' });
  expect(commitAndSync.run).not.toHaveBeenCalled();
  expect(commitAndSync.commitOnly).not.toHaveBeenCalled();
  expect(sync.sync).toHaveBeenCalledTimes(1); // pull --rebase + push only
});

test('flush reports a sync failure as such when nothing is pending', async () => {
  const { scheduler, sync } = make();
  sync.sync.mockResolvedValue({ ok: false, error: 'network' });
  await expect(scheduler.flush()).resolves.toEqual({ ok: false, error: 'network' });
});
