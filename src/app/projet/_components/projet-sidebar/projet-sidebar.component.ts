import {
  Component,
  Input,
  HostListener,
  Output,
  EventEmitter,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { Filiale } from '../../_services/filiale.service';

interface MenuItem {
  icon: string;
  label: string;
  route: string;
  badge?: number;
  exact?: boolean;
}

@Component({
  selector: 'app-projet-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './projet-sidebar.component.html',
  styleUrl: './projet-sidebar.component.scss',
})
export class ProjetSidebarComponent implements OnInit {
  @Input() isOpen = true;
  @Input() selectedFiliale: Filiale | null = null;
  @Output() closeSidebarEvent = new EventEmitter<void>();

  isMobile = false;
  currentUser: any = null;
  userServiceName = '';

  constructor(private service: PublicServiceService) {
    this.checkScreenSize();
  }

  ngOnInit(): void {
    this.loadUserInfo();
  }

  loadUserInfo(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.currentUser = res.data;
        this.userServiceName = res.data?.services?.[0]?.libelle || 'Service';
      },
    });
  }

  // Menu Principal
  mainMenuItems: MenuItem[] = [
    {
      icon: 'dashboard',
      label: 'Tableau de bord',
      route: '/projet/dashboard',
      exact: true,
    },
  ];

  // Menu Gestion de Projet
  projetMenuItems: MenuItem[] = [
    {
      icon: 'folder',
      label: 'Projets',
      route: '/projet/liste',
    },
    {
      icon: 'task_alt',
      label: 'Tâches',
      route: '/projet/taches',
    },
    {
      icon: 'timeline',
      label: 'Planning',
      route: '/projet/planning',
    },
    {
      icon: 'groups',
      label: 'Équipes',
      route: '/projet/equipes',
    },
  ];

  // Menu Suivi
  suiviMenuItems: MenuItem[] = [
    {
      icon: 'assessment',
      label: 'Rapports',
      route: '/projet/rapports',
    },
    {
      icon: 'history',
      label: 'Historique',
      route: '/projet/historique',
    },
  ];

  @HostListener('window:resize')
  onResize() {
    this.checkScreenSize();
  }

  checkScreenSize() {
    this.isMobile = window.innerWidth < 1024;
  }

  onMobileItemClick() {
    if (this.isMobile) {
      this.closeSidebar();
    }
  }

  closeSidebar() {
    this.closeSidebarEvent.emit();
  }
}
