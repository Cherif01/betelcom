// shared/services/loader/loader.service.ts
import { Injectable, NgZone } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { distinctUntilChanged } from 'rxjs/operators';

/**
 * Service de gestion du spinner global.
 *
 * Comportement :
 * - `show()` incrémente le compteur mais n'affiche le spinner qu'après {@link SHOW_DELAY_MS}.
 *   → Les requêtes rapides (< 350 ms) ne déclenchent pas le spinner overlay,
 *     ce qui évite le "double spinner" quand un composant a déjà son propre `<mat-spinner>`
 *     dans un bouton de formulaire (login, save, refresh…).
 * - Une fois affiché, le spinner reste visible au moins {@link MIN_VISIBLE_MS}
 *   pour éviter les clignotements (show → hide immédiat).
 */
@Injectable({
  providedIn: 'root',
})
export class LoaderService {
  // Délai avant d'afficher le spinner (ms)
  private static readonly SHOW_DELAY_MS = 350;
  // Durée minimale d'affichage une fois visible (ms)
  private static readonly MIN_VISIBLE_MS = 250;

  private loadingSubject = new BehaviorSubject<boolean>(false);
  private requestCount = 0;
  private showTimer: any = null;
  private shownAt = 0;

  public isLoading$: Observable<boolean> = this.loadingSubject
    .asObservable()
    .pipe(distinctUntilChanged());

  constructor(private ngZone: NgZone) {}

  /**
   * Incrémente le compteur et programme l'affichage du spinner après SHOW_DELAY_MS.
   * Si toutes les requêtes se terminent avant le délai, le spinner n'apparaît jamais.
   */
  show(): void {
    this.requestCount++;

    if (this.requestCount === 1 && !this.loadingSubject.value && this.showTimer === null) {
      this.ngZone.runOutsideAngular(() => {
        this.showTimer = setTimeout(() => {
          this.showTimer = null;
          this.ngZone.run(() => {
            // Encore des requêtes en cours ? affiche le spinner.
            if (this.requestCount > 0) {
              this.shownAt = Date.now();
              this.loadingSubject.next(true);
            }
          });
        }, LoaderService.SHOW_DELAY_MS);
      });
    }
  }

  /**
   * Décrémente le compteur. Masque le spinner uniquement quand toutes les
   * requêtes sont terminées, en respectant MIN_VISIBLE_MS s'il était visible.
   */
  hide(): void {
    this.requestCount = Math.max(0, this.requestCount - 1);
    if (this.requestCount > 0) return;

    // Requête finie avant le délai d'affichage : on annule et on n'affiche jamais
    if (this.showTimer !== null) {
      clearTimeout(this.showTimer);
      this.showTimer = null;
      return;
    }

    if (!this.loadingSubject.value) return;

    const elapsed = Date.now() - this.shownAt;
    const wait = Math.max(0, LoaderService.MIN_VISIBLE_MS - elapsed);

    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        this.ngZone.run(() => {
          if (this.requestCount === 0) {
            this.loadingSubject.next(false);
          }
        });
      }, wait);
    });
  }

  /** Force le masquage immédiat (déconnexion, reset). */
  forceHide(): void {
    this.requestCount = 0;
    if (this.showTimer !== null) {
      clearTimeout(this.showTimer);
      this.showTimer = null;
    }
    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        this.ngZone.run(() => this.loadingSubject.next(false));
      }, 0);
    });
  }

  get isLoading(): boolean {
    return this.loadingSubject.value;
  }

  reset(): void {
    this.requestCount = 0;
    if (this.showTimer !== null) {
      clearTimeout(this.showTimer);
      this.showTimer = null;
    }
    this.loadingSubject.next(false);
  }
}
