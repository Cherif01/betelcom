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
  selector: 'app-projet-index',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './index.component.html',
  styleUrl: './index.component.scss',
})
export class ProjetIndexComponent implements OnInit {
  private router = inject(Router);
  private service = inject(PublicServiceService);

  loading = true;
  currentUser: any = null;
  greeting = '';
  userServiceName = '';

  // Stats Cards
  stats: StatCard[] = [
    {
      icon: 'folder',
      label: 'Projets Actifs',
      value: 0,
      change: 'En cours',
      changeType: 'positive',
      color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      route: '/projet/liste',
    },
    {
      icon: 'task_alt',
      label: 'Tâches à faire',
      value: 0,
      change: 'Cette semaine',
      changeType: 'neutral',
      color: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      route: '/projet/taches',
    },
    {
      icon: 'check_circle',
      label: 'Tâches terminées',
      value: 0,
      change: 'Ce mois',
      changeType: 'positive',
      color: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    },
    {
      icon: 'schedule',
      label: 'En retard',
      value: 0,
      change: 'À traiter',
      changeType: 'negative',
      color: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      route: '/projet/taches',
    },
  ];

  // Quick Actions
  quickActions: QuickAction[] = [
    {
      icon: 'add_circle',
      label: 'Nouveau Projet',
      color: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      action: 'new-projet',
    },
    {
      icon: 'assignment_add',
      label: 'Nouvelle Tâche',
      color: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      action: 'new-tache',
    },
    {
      icon: 'groups',
      label: 'Équipes',
      color: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      action: 'equipes',
    },
    {
      icon: 'assessment',
      label: 'Rapports',
      color: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
      action: 'rapports',
    },
  ];

  // Recent Projects
  recentProjets: any[] = [];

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
    this.stats[0].value = 12;
    this.stats[1].value = 8;
    this.stats[2].value = 45;
    this.stats[3].value = 3;

    this.recentProjets = [
      {
        id: 1,
        nom: 'Projet Alpha',
        description: 'Développement application web',
        progression: 75,
        statut: 'en_cours',
        dateDebut: '2024-01-15',
        dateFin: '2024-06-30',
      },
      {
        id: 2,
        nom: 'Projet Beta',
        description: 'Migration infrastructure',
        progression: 40,
        statut: 'en_cours',
        dateDebut: '2024-02-01',
        dateFin: '2024-08-15',
      },
      {
        id: 3,
        nom: 'Projet Gamma',
        description: 'Formation équipe technique',
        progression: 100,
        statut: 'termine',
        dateDebut: '2024-01-01',
        dateFin: '2024-03-31',
      },
    ];
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  onQuickAction(action: QuickAction): void {
    switch (action.action) {
      case 'new-projet':
        this.router.navigate(['/projet/nouveau']);
        break;
      case 'new-tache':
        this.router.navigate(['/projet/taches/nouveau']);
        break;
      case 'equipes':
        this.router.navigate(['/projet/equipes']);
        break;
      case 'rapports':
        this.router.navigate(['/projet/rapports']);
        break;
    }
  }

  viewProjet(projet: any): void {
    this.router.navigate(['/projet/detail', projet.id]);
  }

  getStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      en_cours: 'info',
      termine: 'success',
      en_attente: 'warning',
      annule: 'error',
    };
    return statusMap[status] || 'neutral';
  }

  getStatusLabel(status: string): string {
    const labelMap: { [key: string]: string } = {
      en_cours: 'En cours',
      termine: 'Terminé',
      en_attente: 'En attente',
      annule: 'Annulé',
    };
    return labelMap[status] || status;
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}
