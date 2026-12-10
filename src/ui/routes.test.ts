import { Injector, runInInjectionContext } from '@angular/core';
import { Router } from '@angular/router';
import { render, screen, userEvent, waitFor } from '@ng-native/testing';
import { Subject } from 'rxjs';
import { expect, test, vi } from 'vitest';
import { HomeComponent } from './home/home.ts';
import { NavigationBarComponent } from './navigation-bar/navigation-bar.ts';
import { initialRedirect, routes, usernameResolver } from './routes.ts';
import { SettingsComponent } from './settings/settings.ts';
import { mocks } from './testing/app-test-setup.ts';

test('usernameResolver: config username wins, connection repoUsername is the fallback, empty otherwise', async () => {
  const run = (providers: unknown[]) =>
    runInInjectionContext(Injector.create({ providers: providers as never }), () => usernameResolver({} as never, {} as never));

  const { initUsername, providers } = mocks({ username: 'Camille' });
  await expect(run(providers)).resolves.toBe('Camille');
  expect(initUsername.readUsername).toHaveBeenCalled();

  const fallback = mocks({ username: null });
  fallback.connection.get.mockResolvedValue({ repoUsername: 'camille-dev' } as never);
  await expect(run(fallback.providers)).resolves.toBe('camille-dev');

  const empty = mocks({ username: null });
  empty.connection.get.mockResolvedValue(null);
  await expect(run(empty.providers)).resolves.toBe('');
});

test('initialRedirect: with a connection, goes to /home at once (local PAL) and flushes in the background, refreshing the PAL store on success', async () => {
  const { scheduler, palData, connection, providers } = mocks();
  connection.has.mockResolvedValue(true);
  const router = { createUrlTree: (commands: unknown[]) => ({ commands }) };
  const all = [...providers.filter((p) => (p as { provide?: unknown }).provide !== Router), { provide: Router, useValue: router }];
  const tree = await runInInjectionContext(Injector.create({ providers: all as never }), () => initialRedirect({} as never, {} as never, {} as never));
  expect(tree).toEqual({ commands: ['/home'] });
  expect(scheduler.flush).toHaveBeenCalled(); // fired in parallel, not awaited before navigating
  await waitFor(() => expect(palData.load).toHaveBeenCalledTimes(1)); // remote data → display refresh
});

test('initialRedirect: a failed startup flush does not refresh the PAL store (local data stays)', async () => {
  const { scheduler, palData, connection, providers } = mocks();
  connection.has.mockResolvedValue(true);
  scheduler.flush.mockResolvedValue({ ok: false, error: 'network' });
  const router = { createUrlTree: (commands: unknown[]) => ({ commands }) };
  const all = [...providers.filter((p) => (p as { provide?: unknown }).provide !== Router), { provide: Router, useValue: router }];
  const tree = await runInInjectionContext(Injector.create({ providers: all as never }), () => initialRedirect({} as never, {} as never, {} as never));
  expect(tree).toEqual({ commands: ['/home'] });
  await new Promise((r) => setTimeout(r, 20));
  expect(palData.load).not.toHaveBeenCalled();
});

test('initialRedirect: without a connection, no sync, goes to /init', async () => {
  const { sync, providers } = mocks();
  const router = { createUrlTree: (commands: unknown[]) => ({ commands }) };
  const all = [...providers.filter((p) => (p as { provide?: unknown }).provide !== Router), { provide: Router, useValue: router }];
  const tree = await runInInjectionContext(Injector.create({ providers: all as never }), () => initialRedirect({} as never, {} as never, {} as never));
  expect(sync.sync).not.toHaveBeenCalled();
  expect(tree).toEqual({ commands: ['/init'] });
});

test('routes: /home and /settings are top-level screens, /init is separate (bar hidden there by app.ts)', () => {
  expect(routes.some((r) => r.path === 'home' && r.component === HomeComponent)).toBe(true);
  expect(routes.some((r) => r.path === 'settings' && r.component === SettingsComponent)).toBe(true);
  expect(routes.some((r) => r.path === 'init')).toBe(true);
});

test('navigation-bar: renders one item per entry and navigates with replaceUrl on press', async () => {
  const navigateByUrl = vi.fn();
  const events = new Subject<unknown>();
  const router = { url: '/home', events, navigateByUrl };
  await render(NavigationBarComponent, {
    providers: [{ provide: Router, useValue: router }],
    inputs: {
      items: [
        { path: '/home', title: 'Home' },
        { path: '/settings', title: 'Réglages', glyph: '⚙' },
      ],
    },
  });

  expect(screen.getByText('Home')).toBeTruthy();
  expect(screen.getByText('Réglages')).toBeTruthy();

  const user = userEvent.setup();
  await user.press(screen.getByRole('tab', { name: 'Réglages' }));
  expect(navigateByUrl).toHaveBeenCalledWith('/settings', { replaceUrl: true });
});
