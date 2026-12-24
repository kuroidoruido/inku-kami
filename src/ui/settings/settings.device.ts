import { press, render, screen, settle } from '@ng-native/testing/device';
import { expect, it } from 'vitest';
import { mocks, storedConnection } from '../testing/app-test-setup.ts';
import { SettingsComponent } from './settings.ts';

/**
 * Runs inside the app on a real device (`npx vitest --project android`): the settings screen's
 * "Développeur" section — the 6-tap debug toggle on the version, and the commit/push countdown
 * lines driven by the write scheduler's debounce deadlines — on real native views, where text
 * measurement and rendering are the platform's own. The component renders with the shared
 * `mocks()` providers (as in settings.test.ts), so the fake WriteScheduler's deadline signals
 * drive the countdowns.
 */
it('settings: 6 taps on the version reveal the Développeur section, whose countdowns tick and fall back on a real device', async () => {
  const { connection, scheduler, toast, providers } = mocks();
  storedConnection(connection);
  await render(SettingsComponent, { providers, inputs: { username: 'Camille' } });
  await screen.findByText('1.2.3');
  expect(screen.queryByTestId('debug-section')).toBeNull();

  // 6 consecutive taps on the version (within 2 s of each other) toggle debug mode on.
  const version = screen.getByRole('button', { name: "Version de l'application" });
  for (let i = 0; i < 5; i++) await press(version);
  expect(screen.queryByTestId('debug-section')).toBeNull(); // 5 taps: not yet
  await press(version); // 6th tap: debug ON
  await screen.findByTestId('debug-section');
  expect(connection.setDebug).toHaveBeenCalledWith(true);
  expect(toast.show).toHaveBeenCalledWith('Mode développeur activé');

  // No debounce timer pending: both lines show their "nothing pending" fallback, on the
  // countdown testIDs themselves.
  await screen.findByText('Pas de commit en attente');
  expect(JSON.stringify(screen.getByTestId('commit-countdown'))).toContain('Pas de commit en attente');
  expect(JSON.stringify(screen.getByTestId('push-countdown'))).toContain('Pas de push en attente');

  // A write action is recorded: the debounced commit (20 s) and push (60 s) deadlines are set —
  // the mock's `record` does not drive the signals, so they are set as the real scheduler would.
  scheduler.record('test: device countdown');
  scheduler.commitDueAt.set(Date.now() + 15_000);
  scheduler.pushDueAt.set(Date.now() + 45_000);
  await settle();
  expect(scheduler.record).toHaveBeenCalledWith('test: device countdown');
  await screen.findByText(/Commit dans \d+ s/);
  expect(screen.getByText(/Push dans \d+ s/)).toBeTruthy();
  // The countdown text sits on the testID nodes themselves.
  expect(JSON.stringify(screen.getByTestId('commit-countdown'))).toMatch(/Commit dans \d+ s/);
  expect(JSON.stringify(screen.getByTestId('push-countdown'))).toMatch(/Push dans \d+ s/);

  // The commit fires (deadline cleared): the commit line falls back to "nothing pending" while
  // the push countdown is still ticking.
  scheduler.commitDueAt.set(null);
  await settle();
  await screen.findByText('Pas de commit en attente');
  expect(JSON.stringify(screen.getByTestId('commit-countdown'))).toContain('Pas de commit en attente');
  expect(screen.getByText(/Push dans \d+ s/)).toBeTruthy();
});
