import { inject } from '@angular/core';
import { CanMatchFn, ResolveFn, Router, Routes } from '@angular/router';
import { HomeComponent } from './home/home.ts';
import { InitComponent } from './init/init.ts';
import { SettingsComponent } from './settings/settings.ts';
import { ConnectionService } from './services/connection.service.ts';
import { GitService } from './services/git.service.ts';
import { logInfo } from './services/logger.ts';
import { TabsComponent } from './tabs/tabs.ts';
import { UsernameComponent } from './username/username.ts';

/**
 * First launch goes to /init unless a connection entry already exists in expo-secure-store
 * (docs/navigation.md §1). With a connection, the repo is synced at startup — pull --rebase,
 * then push — before going to /home; a sync failure is logged, not blocking. The guard
 * returns the UrlTree itself: redirectTo and canMatch cannot be combined on one route
 * (NG04014).
 */
export const initialRedirect: CanMatchFn = async () => {
  const router = inject(Router);
  const connection = inject(ConnectionService);
  const git = inject(GitService);
  if (!(await connection.hasConnection())) return router.createUrlTree(['/init']);
  const sync = await git.sync();
  logInfo('git.sync', sync.ok ? `ok (${sync.result})` : `failed (${sync.error})`);
  return router.createUrlTree(['/home']);
};

/**
 * The home screen's username, resolved before the route activates and handed to
 * HomeComponent's `username` input (withComponentInputBinding): git's config.json first,
 * falling back to the forge login stored in the connection.
 */
export const usernameResolver: ResolveFn<string> = async () => {
  const git = inject(GitService);
  const connection = inject(ConnectionService);
  return (await git.readUsername()) ?? (await connection.get())?.repoUsername ?? '';
};

export const routes: Routes = [
  { path: 'init', component: InitComponent },
  { path: 'init/username', component: UsernameComponent },
  { path: '', pathMatch: 'full', canMatch: [initialRedirect], children: [] },
  {
    // The tab bar (TabsComponent's <native-tabs-outlet>): one <native-tab> per child route.
    path: '',
    component: TabsComponent,
    children: [
      { path: 'home', component: HomeComponent, resolve: { username: usernameResolver } },
      { path: 'settings', component: SettingsComponent, resolve: { username: usernameResolver } },
    ],
  },
  { path: '**', redirectTo: '' },
];
