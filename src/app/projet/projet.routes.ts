import { Routes } from '@angular/router';
import { ProjetIndexComponent } from './_pages/index/index.component';
import { FilialesSelectComponent } from './_pages/filiales-select/filiales-select.component';

export const PROJET_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'filiales',
    pathMatch: 'full',
  },
  {
    path: 'filiales',
    component: FilialesSelectComponent,
  },
  {
    path: 'dashboard',
    component: ProjetIndexComponent,
  },
  {
    path: 'liste',
    loadComponent: () =>
      import('./_pages/projets-liste/projets-liste.component').then(
        (m) => m.ProjetsListeComponent,
      ),
  },
  {
    path: 'detail/:id',
    loadComponent: () =>
      import('./_pages/projet-detail/projet-detail.component').then(
        (m) => m.ProjetDetailComponent,
      ),
  },
];
