import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { StockCategoryContextService } from '../_services/stock-category-context.service';

export const stockCategorySelectedGuard: CanActivateFn = () => {
  const context = inject(StockCategoryContextService);
  const router = inject(Router);

  if (context.serviceId()) {
    return true;
  }
  return router.createUrlTree(['/stock/categories']);
};
