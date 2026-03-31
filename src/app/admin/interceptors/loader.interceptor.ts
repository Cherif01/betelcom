// shared/interceptors/loader.interceptor.ts
import { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoaderService } from '../../shared/services/loader/loader.service';

export const loaderInterceptor: HttpInterceptorFn = (
  req: HttpRequest<any>,
  next
) => {
  const loader = inject(LoaderService);

  // Vérifie si la requête a une option "skipLoader" ou est un GET qu'on veut ignorer
  const skipLoader = req.headers.has('skip-loader');

  if (!skipLoader) {
    loader.show();
  }

  return next(req).pipe(
    finalize(() => {
      if (!skipLoader) {
        loader.hide();
      }
    })
  );
};
