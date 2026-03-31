import { Routes } from '@angular/router';
import { StockIndexComponent } from './_pages/index/index.component';
import { CategoriesSelectComponent } from './_pages/categories-select/categories-select.component';

export const STOCK_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'categories',
    pathMatch: 'full',
  },
  {
    path: 'categories',
    component: CategoriesSelectComponent,
  },
  {
    path: 'dashboard',
    component: StockIndexComponent,
  },
  // TODO: Ajouter les autres routes au fur et à mesure
  // {
  //   path: 'articles',
  //   loadComponent: () => import('./_pages/articles/articles.component').then(m => m.ArticlesComponent),
  // },
  // {
  //   path: 'entrees',
  //   loadComponent: () => import('./_pages/entrees/entrees.component').then(m => m.EntreesComponent),
  // },
  // {
  //   path: 'sorties',
  //   loadComponent: () => import('./_pages/sorties/sorties.component').then(m => m.SortiesComponent),
  // },
  // {
  //   path: 'inventaire',
  //   loadComponent: () => import('./_pages/inventaire/inventaire.component').then(m => m.InventaireComponent),
  // },
  // {
  //   path: 'alertes',
  //   loadComponent: () => import('./_pages/alertes/alertes.component').then(m => m.AlertesComponent),
  // },
  // {
  //   path: 'rapports',
  //   loadComponent: () => import('./_pages/rapports/rapports.component').then(m => m.RapportsComponent),
  // },
  // {
  //   path: 'historique',
  //   loadComponent: () => import('./_pages/historique/historique.component').then(m => m.HistoriqueComponent),
  // },
];
