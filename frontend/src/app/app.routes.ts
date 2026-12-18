import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'translator',
  },
  {
    path: 'translator',
    loadComponent: () =>
      import('./pages/translator/translator-page.component').then(
        (m) => m.TranslatorPageComponent
      ),
    title: 'Translator | VoiceBridge — Connecting Worlds Through Words.',
  },
  {
    path: 'multi-language',
    loadComponent: () =>
      import('./pages/multi-language/multi-language-page.component').then(
        (m) => m.MultiLanguagePageComponent
      ),
    title: 'Multi-Language | VoiceBridge — Connecting Worlds Through Words.',
  },
  {
    path: 'history',
    loadComponent: () =>
      import('./pages/history/history-page.component').then((m) => m.HistoryPageComponent),
    title: 'History | VoiceBridge — Connecting Worlds Through Words.',
  },
  {
    path: 'about',
    loadComponent: () =>
      import('./pages/about/about-page.component').then((m) => m.AboutPageComponent),
    title: 'About | VoiceBridge — Connecting Worlds Through Words.',
  },
  {
    path: '**',
    redirectTo: 'translator',
  },
];
