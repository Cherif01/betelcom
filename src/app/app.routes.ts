import { Routes } from '@angular/router';
import { NotfoundComponent } from './shared/notfound/notfound.component';
import { HomeComponent } from './landing/home/home.component';
import { ServicesHubComponent } from './landing/services-hub/services-hub.component';
import { LoginComponent } from './admin/components/auth/login/login.component';
import { AuthGuard } from './admin/guards/auth.guard';
import { AdminGuard } from './admin/guards/admin.guard';
import { ScanPresenceComponent } from './admin/components/time/scan-presence/scan-presence.component';
import { FullComponent } from './shared/layouts/full/full.component';
import { BlankComponent } from './shared/layouts/blank/blank.component';
import { ProjetLayoutComponent } from './projet/_components/projet-layout/projet-layout.component';
import { StockLayoutComponent } from './stock/_components/stock-layout/stock-layout.component';
import { MaintenanceSitesLayoutComponent } from './maintenance-sites/_components/maintenance-sites-layout/maintenance-sites-layout.component';
import { PrestataireSousTraitanceLayoutComponent } from './prestataire-sous-traitance/_components/prestataire-sous-traitance-layout/prestataire-sous-traitance-layout.component';

export const APP_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  {
    path: 'auth',
    component: LoginComponent,
  },
  {
    path: 'home',
    component: HomeComponent,
  },
  {
    path: 'apps',
    component: ServicesHubComponent,
    canActivate: [AuthGuard],
  },
  {
    path: 'scan-presence',
    component: ScanPresenceComponent,
    canActivate: [AuthGuard], // 🚨 protège la page
  },
  {
    path: 'sgrh',
    component: FullComponent,
    loadChildren: () =>
      import('./admin/components/admin.routes').then((m) => m.ADMIN_ROUTES),
    canActivate: [AuthGuard], // 🚨 protège la page
  },
  {
    path: 'portail-admin',
    component: BlankComponent,
    loadChildren: () =>
      import('./portail/portail.routes').then((m) => m.PORTAIL_ROUTES),
    canActivate: [AuthGuard], // 🚨 protège la page
  },
  {
    path: 'projet',
    component: ProjetLayoutComponent,
    loadChildren: () =>
      import('./projet/projet.routes').then((m) => m.PROJET_ROUTES),
    canActivate: [AdminGuard], // 🔒 Réservé aux admin/super-admin
  },
  {
    path: 'stock',
    component: StockLayoutComponent,
    loadChildren: () =>
      import('./stock/stock.routes').then((m) => m.STOCK_ROUTES),
    canActivate: [AuthGuard], // 🚨 protège la page
  },
  {
    path: 'maintenance-sites',
    component: MaintenanceSitesLayoutComponent,
    loadChildren: () =>
      import('./maintenance-sites/maintenance-sites.routes').then(
        (m) => m.MAINTENANCE_SITES_ROUTES,
      ),
    canActivate: [AdminGuard], // 🔒 En développement — réservé aux admins
  },
  {
    path: 'prestataire-sous-traitance',
    component: PrestataireSousTraitanceLayoutComponent,
    loadChildren: () =>
      import(
        './prestataire-sous-traitance/prestataire-sous-traitance.routes'
      ).then((m) => m.PRESTATAIRE_SOUS_TRAITANCE_ROUTES),
    canActivate: [AdminGuard], // 🔒 En développement — réservé aux admins
  },
  {
    path: 'notfound',
    component: NotfoundComponent,
  },
  {
    path: '**',
    redirectTo: 'home', // ⬅️ au lieu de /sgrh
    pathMatch: 'full',
  },
];
