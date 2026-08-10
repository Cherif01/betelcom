import { Routes } from '@angular/router';
import { PrestataireSousTraitanceIndexComponent } from './_pages/index/index.component';

export const PRESTATAIRE_SOUS_TRAITANCE_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    component: PrestataireSousTraitanceIndexComponent,
  },
];
