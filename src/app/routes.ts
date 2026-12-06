import { inject } from '@angular/core';
import { CanMatchFn, Router, Routes } from '@angular/router';
import { HomeComponent } from './home/home.ts';
import { InitComponent } from './init/init.ts';
import { ConnectionService } from './services/connection.service.ts';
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

export const routes: Routes = [
  { path: 'init', component: InitComponent },
  { path: 'init/username', component: UsernameComponent },
  { path: 'home', component: HomeComponent },
  { path: '', pathMatch: 'full', canMatch: [initialRedirect], children: [] },
  { path: '**', redirectTo: '' },
];
