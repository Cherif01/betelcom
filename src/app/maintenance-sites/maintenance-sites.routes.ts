import { Routes } from '@angular/router';
import { MaintenanceSitesIndexComponent } from './_pages/index/index.component';

export const MAINTENANCE_SITES_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    component: MaintenanceSitesIndexComponent,
  },
];
