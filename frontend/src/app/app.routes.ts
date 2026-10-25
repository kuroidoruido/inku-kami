import { Routes } from '@angular/router';
import { AboutComponent } from './about/about.component';
import { HomeComponent } from './home/home.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'about',
    component: AboutComponent,
    title: 'Inku Kami - À Propos de',
  },
  {
    path: 'settings/about',
    component: AboutComponent,
    title: 'Inku Kami - À Propos de',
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
    path: 'dashboard',
    loadChildren: () => import('./dashboard/dashboard.routes').then((m) => m.routes),
  },
];
