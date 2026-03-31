// shared/services/loader/loader.service.ts
import { Injectable, NgZone } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged, debounceTime } from 'rxjs/operators';

@Injectable({
  providedIn: 'root',
})
export class LoaderService {
  private loadingSubject = new BehaviorSubject<boolean>(false);
  private requestCount = 0;

  // ✅ Observable avec debounce pour éviter les changements rapides
  public isLoading$: Observable<boolean> = this.loadingSubject
    .asObservable()
    .pipe(
      distinctUntilChanged(),
      debounceTime(0) // Déplace le changement au prochain cycle
    );

  constructor(private ngZone: NgZone) {}

  /**
   * ✅ Afficher le loader
   * Utilise setTimeout pour déplacer le changement vers le prochain cycle
   * et éviter l'erreur ExpressionChangedAfterItHasBeenCheckedError
   */
  show(): void {
    this.requestCount++;

    // Exécuter en dehors de la zone Angular pour éviter les détections inutiles
    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        this.ngZone.run(() => {
          this.loadingSubject.next(true);
        });
      }, 0);
    });
  }

  /**
   * ✅ Masquer le loader
   * Décrémente le compteur et masque seulement si aucune requête en cours
   */
  hide(): void {
    this.requestCount = Math.max(0, this.requestCount - 1);

    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        this.ngZone.run(() => {
          if (this.requestCount === 0) {
            this.loadingSubject.next(false);
          }
        });
      }, 0);
    });
  }

  /**
   * ✅ Forcer le masquage (reset complet)
   */
  forceHide(): void {
    this.requestCount = 0;

    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        this.ngZone.run(() => {
          this.loadingSubject.next(false);
        });
      }, 0);
    });
  }

  /**
   * ✅ Obtenir l'état actuel
   */
  get isLoading(): boolean {
    return this.loadingSubject.value;
  }

  /**
   * ✅ Réinitialiser le service
   */
  reset(): void {
    this.requestCount = 0;
    this.loadingSubject.next(false);
  }
}
