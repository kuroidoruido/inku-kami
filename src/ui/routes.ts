import { inject } from '@angular/core';
import { type CanMatchFn, type ResolveFn, Router, type Routes } from '@angular/router';
import { logInfo } from '../domain/logger.ts';
import type { PalItem } from '../domain/pal.ts';
import { ConnectionStorePort } from '../domain/ports/connection-store.port.ts';
import { InitUsername } from '../domain/workflows/init-username.ts';
import { Introspect, type IntrospectResult } from '../domain/workflows/introspect.ts';
import { LoadHome, type PalData } from '../domain/workflows/load-home.ts';
import { LoadSearch } from '../domain/workflows/load-search.ts';
import { LoadStats, type StatsData } from '../domain/workflows/load-stats.ts';
import { WriteScheduler } from '../domain/workflows/write-scheduler.ts';
import { DebugComponent } from './debug/debug.ts';
import { HomeComponent } from './home/home.ts';
import { InitComponent } from './init/init.ts';
import { PalDataStore } from './pal-data.ts';
import { PalYearComponent } from './pal-year/pal-year.ts';
import { SearchComponent } from './search/search.ts';
import { SettingsComponent } from './settings/settings.ts';
import { StatsComponent } from './stats/stats.ts';
import { UsernameComponent } from './username/username.ts';

/**
 * First launch goes to /init unless a connection entry already exists in the secure store
 * (docs/navigation.md §1). With a connection, /home is shown AT ONCE with the LOCAL PAL (the
 * palResolver reads the worktree), while a flush runs in parallel in the background — commit
 * any pending write NOW (debounce ignored), then pull --rebase and push (WriteScheduler) —
 * so unpushed local commits from a killed session are pushed too. When it succeeds, the
 * pulled data reloads the PalDataStore, which the home listens to: the display refreshes with
 * the remote changes without relaunching. A failure is only logged. The guard returns the
 * UrlTree itself: redirectTo and canMatch cannot be combined on one route (NG04014).
 */
export const initialRedirect: CanMatchFn = async () => {
  const router = inject(Router);
  const store = inject(ConnectionStorePort);
  const scheduler = inject(WriteScheduler);
  const palData = inject(PalDataStore);
  if (!(await store.has())) return router.createUrlTree(['/init']);
  void scheduler.flush().then((outcome) => {
    logInfo('git.sync', outcome.ok ? `ok (${outcome.result})` : `failed (${outcome.error})`);
    if (outcome.ok) void palData.load();
  });
  return router.createUrlTree(['/home']);
};

/**
 * The screens' username, resolved before the route activates and handed to the component's
 * `username` input (withComponentInputBinding): the repo's config.json first (InitUsername),
 * falling back to the forge login stored in the connection.
 */
export const usernameResolver: ResolveFn<string> = async () => {
  const initUsername = inject(InitUsername);
  const store = inject(ConnectionStorePort);
  return (await initUsername.readUsername()) ?? (await store.get())?.repoUsername ?? '';
};

/**
 * The home screen's PAL, resolved before the route activates and handed to HomeComponent's
 * `pal` input (withComponentInputBinding): the LoadHome use case reads the neighbouring
 * years' files through the GitPort, picks the one covering today (ClockPort) and parses it.
 */
export const palResolver: ResolveFn<PalData> = async () => inject(LoadHome).pal();

/**
 * The years that have a PAL file in the repo, for the year picker of /pal (most recent
 * first): `<root>/<year>.md` files listed through the GitPort.
 */
export const palYearsResolver: ResolveFn<number[]> = async () => inject(LoadHome).years();

/**
 * The debug view's content, resolved before /debug activates: the `tree`-like listing of the
 * connection's rootPath directory in the repo (Introspect use case).
 */
export const debugTreeResolver: ResolveFn<IntrospectResult> = async () => inject(Introspect).run();

/**
 * The /stats screen's years (for its picker, most recent first) and its initial stats — the
 * current calendar year's, resolved before the route activates and handed to the
 * component's `years`/`stats` inputs (withComponentInputBinding).
 */
export const statsYearsResolver: ResolveFn<number[]> = async () => inject(LoadStats).years();

export const statsResolver: ResolveFn<StatsData> = async () => {
  const stats = inject(LoadStats);
  const years = await stats.years();
  return stats.statsFor(years[0] ?? new Date().getFullYear());
};

/**
 * The /search screen's books, resolved before the route activates: every item of every
 * `<year>.md` file of the repo (LoadSearch), handed to the component's `items` input.
 */
export const searchItemsResolver: ResolveFn<readonly PalItem[]> = async () => inject(LoadSearch).allItems();

export const routes: Routes = [
  { path: 'init', component: InitComponent },
  { path: 'init/username', component: UsernameComponent },
  { path: 'home', component: HomeComponent, resolve: { username: usernameResolver, pal: palResolver } },
  { path: 'pal', component: PalYearComponent, resolve: { pal: palResolver, years: palYearsResolver } },
  { path: 'stats', component: StatsComponent, resolve: { years: statsYearsResolver, stats: statsResolver } },
  { path: 'search', component: SearchComponent, resolve: { items: searchItemsResolver } },
  { path: 'settings', component: SettingsComponent, resolve: { username: usernameResolver } },
  { path: 'debug', component: DebugComponent, resolve: { tree: debugTreeResolver } },
  { path: '', pathMatch: 'full', canMatch: [initialRedirect], children: [] },
  { path: '**', redirectTo: '' },
];
