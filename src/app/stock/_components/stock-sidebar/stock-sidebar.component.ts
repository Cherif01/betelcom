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
import { StockCategory } from '../../_services/stock-category.service';

interface MenuItem {
  icon: string;
  label: string;
  route: string;
  badge?: number;
  exact?: boolean;
}

@Component({
  selector: 'app-stock-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './stock-sidebar.component.html',
  styleUrl: './stock-sidebar.component.scss',
})
export class StockSidebarComponent implements OnInit {
  @Input() isOpen = true;
  @Input() selectedCategory: StockCategory | null = null;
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
      route: '/stock/dashboard',
      exact: true,
    },
  ];

  // Menu Gestion de Stock
  stockMenuItems: MenuItem[] = [
    {
      icon: 'inventory_2',
      label: 'Articles',
      route: '/stock/articles',
    },
    {
      icon: 'input',
      label: 'Entrées',
      route: '/stock/entrees',
    },
    {
      icon: 'output',
      label: 'Sorties',
      route: '/stock/sorties',
    },
    {
      icon: 'fact_check',
      label: 'Inventaire',
      route: '/stock/inventaire',
    },
  ];

  // Menu Suivi
  suiviMenuItems: MenuItem[] = [
    {
      icon: 'warning',
      label: 'Alertes',
      route: '/stock/alertes',
    },
    {
      icon: 'assessment',
      label: 'Rapports',
      route: '/stock/rapports',
    },
    {
      icon: 'history',
      label: 'Historique',
      route: '/stock/historique',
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
