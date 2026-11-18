import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./settings.component').then((m) => m.SettingsComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./settings-account.component').then(
            (m) => m.SettingsAccountComponent,
          ),
        title: 'Inku Kami - Réglages',
      },
      {
        path: 'config',
        loadComponent: () =>
          import('./settings-config.component').then(
            (m) => m.SettingsConfigComponent,
          ),
        title: 'Inku Kami - Config',
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./settings-about.component').then(
            (m) => m.SettingsAboutComponent,
          ),
        title: 'Inku Kami - À Propos',
      },
    ],
  },
];
