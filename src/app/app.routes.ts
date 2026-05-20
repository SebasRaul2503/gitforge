import type { Routes } from '@angular/router';

export const APP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/workbench/workbench.component').then((m) => m.WorkbenchComponent),
    title: 'GitForge — Interactive Git Internals Visualizer',
  },
  { path: '**', redirectTo: '' },
];
