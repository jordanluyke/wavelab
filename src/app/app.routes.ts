import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/lab/lab').then((m) => m.Lab),
  },
];
