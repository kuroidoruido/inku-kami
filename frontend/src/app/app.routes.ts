import { inject } from '@angular/core';
import { CanActivateFn, Routes } from '@angular/router';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Redirige `/` vers la pile de lecture ou le login selon l'etat de connexion. */
export const homeRedirectGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).username() === null
    ? router.parseUrl('/login')
    : router.parseUrl('/user/read-stack');
};

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [homeRedirectGuard],
    loadComponent: () => import('./home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'settings',
    loadChildren: () => import('./settings/settings.routes').then((m) => m.routes),
  },
  {
    path: 'theme',
    title: 'Inku Kami - Thème',
    loadChildren: () => import('./theme/theme.routes').then((m) => m.routes),
  },
  {
    path: '',
    loadChildren: () => import('./auth/auth.routes').then((m) => m.routes),
  },
  {
    path: 'user',
    loadChildren: () => import('./dashboard/dashboard.routes').then((m) => m.routes),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./not-found/not-found.component').then((m) => m.NotFoundComponent),
    title: 'Inku Kami - Page introuvable',
  },
];
