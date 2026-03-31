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

  // Expertise Items
  expertiseItems = [
    {
      icon: 'engineering',
      title: 'Équipe Qualifiée',
      description: 'Ingénieurs et techniciens certifiés avec plus de 10 ans d\'expérience terrain.',
      stat: '50+',
      statLabel: 'Experts',
    },
    {
      icon: 'precision_manufacturing',
      title: 'Équipements Modernes',
      description: 'Parc matériel de dernière génération pour des interventions précises et efficaces.',
      stat: '100%',
      statLabel: 'Équipé',
    },
    {
      icon: 'verified',
      title: 'Qualité Certifiée',
      description: 'Respect des normes internationales et certifications de qualité.',
      stat: 'ISO',
      statLabel: 'Certifié',
    },
    {
      icon: 'schedule',
      title: 'Délais Respectés',
      description: 'Engagement sur les délais de livraison avec un suivi rigoureux des projets.',
      stat: '98%',
      statLabel: 'À temps',
    },
    {
      icon: 'support_agent',
      title: 'Support 24/7',
      description: 'Équipe de maintenance disponible en permanence pour vos urgences.',
      stat: '24h',
      statLabel: 'Réponse',
    },
  ];

  // Recent Projects
  recentProjects = [
    {
      title: 'Backbone Fibre Conakry',
      description: 'Déploiement de 120km de fibre optique pour le réseau backbone urbain.',
      type: 'fiber',
      typeLabel: 'Fibre Optique',
      icon: 'cable',
      location: 'Conakry',
      year: '2024',
    },
    {
      title: 'Sites 4G/5G Orange',
      description: 'Installation de 35 pylônes télécom pour le déploiement 4G/5G.',
      type: 'tower',
      typeLabel: 'Pylônes',
      icon: 'cell_tower',
      location: 'Guinée',
      year: '2024',
    },
    {
      title: 'Data Center Kaloum',
      description: 'Construction du bâtiment technique et infrastructure électrique.',
      type: 'btp',
      typeLabel: 'BTP',
      icon: 'domain',
      location: 'Kaloum',
      year: '2023',
    },
    {
      title: 'Réseau FTTH Kipé',
      description: 'Câblage fibre optique pour 2000 foyers en zone résidentielle.',
      type: 'fiber',
      typeLabel: 'Fibre Optique',
      icon: 'router',
      location: 'Ratoma',
      year: '2024',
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
