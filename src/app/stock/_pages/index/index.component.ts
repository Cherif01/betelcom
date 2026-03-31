import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

interface StatCard {
  icon: string;
  label: string;
  value: number | string;
  change: string;
  changeType: 'positive' | 'negative' | 'neutral';
  color: string;
  route?: string;
}

interface QuickAction {
  icon: string;
  label: string;
  color: string;
  action: string;
}

@Component({
  selector: 'app-stock-index',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './index.component.html',
  styleUrl: './index.component.scss',
})
export class StockIndexComponent implements OnInit {
  private router = inject(Router);
  private service = inject(PublicServiceService);

  loading = true;
  currentUser: any = null;
  greeting = '';
  userServiceName = '';

  // Stats Cards
  stats: StatCard[] = [
    {
      icon: 'inventory_2',
      label: 'Articles en stock',
      value: 0,
      change: 'Total',
      changeType: 'positive',
      color: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
      route: '/stock/articles',
    },
    {
      icon: 'input',
      label: 'Entrées du mois',
      value: 0,
      change: 'Ce mois',
      changeType: 'positive',
      color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      route: '/stock/entrees',
    },
    {
      icon: 'output',
      label: 'Sorties du mois',
      value: 0,
      change: 'Ce mois',
      changeType: 'neutral',
      color: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      route: '/stock/sorties',
    },
    {
      icon: 'warning',
      label: 'Stock faible',
      value: 0,
      change: 'À réapprovisionner',
      changeType: 'negative',
      color: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      route: '/stock/alertes',
    },
  ];

  // Quick Actions
  quickActions: QuickAction[] = [
    {
      icon: 'add_circle',
      label: 'Nouvelle Entrée',
      color: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
      action: 'new-entree',
    },
    {
      icon: 'remove_circle',
      label: 'Nouvelle Sortie',
      color: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      action: 'new-sortie',
    },
    {
      icon: 'fact_check',
      label: 'Inventaire',
      color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      action: 'inventaire',
    },
    {
      icon: 'assessment',
      label: 'Rapports',
      color: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
      action: 'rapports',
    },
  ];

  // Recent Movements
  recentMovements: any[] = [];

  ngOnInit(): void {
    this.setGreeting();
    this.loadUserInfo();
    this.loadData();
  }

  setGreeting(): void {
    const hour = new Date().getHours();
    if (hour < 12) {
      this.greeting = 'Bonjour';
    } else if (hour < 18) {
      this.greeting = 'Bon après-midi';
    } else {
      this.greeting = 'Bonsoir';
    }
  }

  loadUserInfo(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.currentUser = res.data;
        this.userServiceName = res.data?.services?.[0]?.libelle || 'Service';
      },
    });
  }

  loadData(): void {
    this.loading = false;
    // TODO: Load real data from API
    // Simulation de données
    this.stats[0].value = 1250;
    this.stats[1].value = 45;
    this.stats[2].value = 38;
    this.stats[3].value = 12;

    this.recentMovements = [
      {
        id: 1,
        type: 'entree',
        article: 'Ordinateur portable HP',
        quantite: 10,
        date: '2024-03-15',
        utilisateur: 'Jean Dupont',
      },
      {
        id: 2,
        type: 'sortie',
        article: 'Câble HDMI',
        quantite: 5,
        date: '2024-03-14',
        utilisateur: 'Marie Martin',
      },
      {
        id: 3,
        type: 'entree',
        article: 'Souris sans fil',
        quantite: 25,
        date: '2024-03-13',
        utilisateur: 'Pierre Durand',
      },
      {
        id: 4,
        type: 'sortie',
        article: 'Clavier mécanique',
        quantite: 3,
        date: '2024-03-12',
        utilisateur: 'Sophie Bernard',
      },
    ];
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  onQuickAction(action: QuickAction): void {
    switch (action.action) {
      case 'new-entree':
        this.router.navigate(['/stock/entrees/nouveau']);
        break;
      case 'new-sortie':
        this.router.navigate(['/stock/sorties/nouveau']);
        break;
      case 'inventaire':
        this.router.navigate(['/stock/inventaire']);
        break;
      case 'rapports':
        this.router.navigate(['/stock/rapports']);
        break;
    }
  }

  getMovementTypeClass(type: string): string {
    return type === 'entree' ? 'success' : 'warning';
  }

  getMovementTypeLabel(type: string): string {
    return type === 'entree' ? 'Entrée' : 'Sortie';
  }

  getMovementIcon(type: string): string {
    return type === 'entree' ? 'input' : 'output';
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
