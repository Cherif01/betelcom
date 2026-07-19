import { Routes } from '@angular/router';
import { StockIndexComponent } from './_pages/index/index.component';
import { StockCategoriesComponent } from './_pages/categories/categories.component';
import { ProduitsComponent } from './_pages/produits/produits.component';
import { FournisseursComponent } from './_pages/fournisseurs/fournisseurs.component';
import { DepotsComponent } from './_pages/depots/depots.component';
import { AchatsComponent } from './_pages/achats/achats.component';
import { ReceptionsComponent } from './_pages/receptions/receptions.component';
import { MouvementsComponent } from './_pages/mouvements/mouvements.component';
import { ParametresComponent } from './_pages/parametres/parametres.component';
import { stockCategorySelectedGuard } from './_guards/stock-category.guard';

export const STOCK_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'categories',
    pathMatch: 'full',
  },
  {
    path: 'categories',
    component: StockCategoriesComponent,
  },
  {
    path: 'dashboard',
    component: StockIndexComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'produits',
    component: ProduitsComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'fournisseurs',
    component: FournisseursComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'depots',
    component: DepotsComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'achats',
    component: AchatsComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'receptions',
    component: ReceptionsComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'mouvements',
    component: MouvementsComponent,
    canActivate: [stockCategorySelectedGuard],
  },
  {
    path: 'parametres',
    component: ParametresComponent,
    canActivate: [stockCategorySelectedGuard],
  },
];
