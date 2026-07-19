import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterModule } from '@angular/router';
import { AuthServiceService } from '../../admin/services/auth/auth-service.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  mobileMenuOpen = false;
  isLoggedIn = false;
  authLoading = true;
  _USER_AUTH_: any = null;
  nbService: any = 0;

  // Features
  features = [
    {
      icon: 'people',
      title: 'Gestion du Personnel',
      description: 'Gérez les informations de vos employés, leurs contrats et leurs documents administratifs.',
    },
    {
      icon: 'event_available',
      title: 'Congés & Absences',
      description: 'Suivi des congés, permissions et absences avec un système de validation intégré.',
    },
    {
      icon: 'schedule',
      title: 'Pointage & Présences',
      description: 'Contrôle des présences et gestion du temps de travail de vos équipes.',
    },
    {
      icon: 'payments',
      title: 'Paie & Bulletins',
      description: 'Génération automatique des bulletins de paie et gestion des éléments variables.',
    },
    {
      icon: 'school',
      title: 'Formations',
      description: 'Planification et suivi des formations pour le développement des compétences.',
    },
    {
      icon: 'analytics',
      title: 'Tableaux de bord',
      description: 'Statistiques et indicateurs RH pour un pilotage efficace de vos ressources.',
    },
  ];

  // Portail Features
  portailFeatures = [
    {
      title: 'Demandes de congés',
      description: 'Soumettez vos demandes de congés et suivez leur validation en temps réel.',
    },
    {
      title: 'Consultation des bulletins',
      description: 'Accédez à vos bulletins de paie et téléchargez-les à tout moment.',
    },
    {
      title: 'Informations personnelles',
      description: 'Consultez et mettez à jour vos informations personnelles et professionnelles.',
    },
    {
      title: 'Historique des demandes',
      description: 'Retrouvez l\'historique complet de toutes vos demandes et leur statut.',
    },
  ];

  // Modules
  modules = [
    {
      icon: 'dashboard',
      title: 'Administration',
      description: 'Gestion complète du système RH',
      color: 'blue',
    },
    {
      icon: 'verified_user',
      title: 'Portail Validation',
      description: 'Espace personnel employé',
      color: 'green',
    },
    {
      icon: 'folder',
      title: 'Gestion de Projets',
      description: 'Suivi des projets et tâches',
      color: 'orange',
    },
    {
      icon: 'inventory',
      title: 'Gestion de Stock',
      description: 'Inventaire et mouvements',
      color: 'blue',
    },
  ];

  constructor(private router: Router, private service: AuthServiceService) {}

  ngOnInit() {
    this.checkLoginStatus();
    if (this.isLoggedIn) {
      this.checkUserFunction();
    }
  }

  checkUserFunction() {
    this.service.getList('auth', 'users/auth').subscribe({
      next: (res: any) => {
        if (res && res.data) {
          this._USER_AUTH_ = res.data;
          this.nbService = res.data.services || [];
        } else {
          this._USER_AUTH_ = null;
        }
        this.authLoading = false;
      },
      error: () => {
        this._USER_AUTH_ = null;
        this.nbService = 0;
        this.authLoading = false;
      },
    });
  }

  checkLoginStatus() {
    if (this.service.isLoggedIn()) {
      this.isLoggedIn = true;
    } else {
      this.isLoggedIn = false;
      this.authLoading = false;
    }
  }

  get canAccessAdmin(): boolean {
    return this.isLoggedIn && !this.authLoading && this._USER_AUTH_ && this._USER_AUTH_.role !== 'user';
  }

  get canAccessPortail(): boolean {
    return this.isLoggedIn && !this.authLoading && this.nbService && this.nbService.length > 0;
  }

  get showLoginButton(): boolean {
    return !this.authLoading && !this.isLoggedIn;
  }

  get showLogoutButton(): boolean {
    return !this.authLoading && this.isLoggedIn;
  }

  logout() {
    localStorage.clear();
    this.isLoggedIn = false;
    this._USER_AUTH_ = null;
    this.nbService = 0;
    this.router.navigate(['/home']);
  }

  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu() {
    this.mobileMenuOpen = false;
  }
}
