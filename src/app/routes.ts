import { inject } from '@angular/core';
import { CanMatchFn, ResolveFn, Router, Routes } from '@angular/router';
import { HomeComponent } from './home/home.ts';
import { InitComponent } from './init/init.ts';
import { ConnectionService } from './services/connection.service.ts';
import { GitService } from './services/git.service.ts';
import { UsernameComponent } from './username/username.ts';

/**
 * First launch goes to /init unless a connection entry already exists in expo-secure-store
 * (docs/navigation.md §1). The guard returns the UrlTree itself: redirectTo and canMatch
 * cannot be combined on one route (NG04014).
 */
const initialRedirect: CanMatchFn = async () => {
  const router = inject(Router);
  return (await inject(ConnectionService).hasConnection())
    ? router.createUrlTree(['/home'])
    : router.createUrlTree(['/init']);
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
  { path: 'home', component: HomeComponent, resolve: { username: usernameResolver } },
  { path: '', pathMatch: 'full', canMatch: [initialRedirect], children: [] },
  { path: '**', redirectTo: '' },
];
