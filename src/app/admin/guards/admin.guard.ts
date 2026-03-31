import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthServiceService } from '../services/auth/auth-service.service';

@Injectable({
  providedIn: 'root',
})
export class AdminGuard implements CanActivate {
  constructor(
    private authService: AuthServiceService,
    private router: Router
  ) {}

  canActivate(): boolean {
    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/auth']);
      return false;
    }

    // Récupérer les données utilisateur (peut être dans 'userData' ou 'user')
    let userData = localStorage.getItem('userData');
    if (!userData) {
      userData = localStorage.getItem('user');
    }

    if (!userData) {
      console.warn('AdminGuard: Aucune donnée utilisateur trouvée');
      this.router.navigate(['/apps']);
      return false;
    }

    try {
      const user = JSON.parse(userData);

      // Récupérer le rôle depuis différentes sources possibles
      // Prioriser role_user.name sur role car role peut être juste "user"
      const role = (
        user.role_user?.name ||
        user.roleUser?.name ||
        user.role ||
        ''
      ).toLowerCase();

      console.log('AdminGuard: Rôle détecté:', role);

      // Vérifier si l'utilisateur est admin ou super-admin
      const isAdmin =
        role.includes('admin') ||
        role.includes('super') ||
        role === 'administrateur';

      if (isAdmin) {
        return true;
      } else {
        console.warn('AdminGuard: Accès refusé pour le rôle:', role);
        this.router.navigate(['/apps']);
        return false;
      }
    } catch (e) {
      console.error('AdminGuard: Erreur parsing userData:', e);
      this.router.navigate(['/apps']);
      return false;
    }
  }
}
