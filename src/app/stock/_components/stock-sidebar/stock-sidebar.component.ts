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
import { ActiveStockService } from '../../_services/stock-category-context.service';

interface MenuItem {
  icon: string;
  label: string;
  route: string;
  badge?: number;
  exact?: boolean;
  color: string;
  colorRgb: string;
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
  @Input() category: ActiveStockService | null = null;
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
      color: '#4F46E5',
      colorRgb: '79, 70, 229',
    },
  ];

  // Menu Configuration
  configMenuItems: MenuItem[] = [
    {
      icon: 'inventory_2',
      label: 'Produits',
      route: '/stock/produits',
      color: '#2563EB',
      colorRgb: '37, 99, 235',
    },
    {
      icon: 'store',
      label: 'Fournisseurs',
      route: '/stock/fournisseurs',
      color: '#059669',
      colorRgb: '5, 150, 105',
    },
    {
      icon: 'warehouse',
      label: 'Dépôts',
      route: '/stock/depots',
      color: '#D97706',
      colorRgb: '217, 119, 6',
    },
  ];

  // Menu Gestion de Stock
  stockMenuItems: MenuItem[] = [
    {
      icon: 'shopping_cart',
      label: 'Achats',
      route: '/stock/achats',
      color: '#E11D48',
      colorRgb: '225, 29, 72',
    },
    {
      icon: 'input',
      label: 'Réceptions',
      route: '/stock/receptions',
      color: '#7C3AED',
      colorRgb: '124, 58, 237',
    },
    {
      icon: 'swap_horiz',
      label: 'Mouvements',
      route: '/stock/mouvements',
      color: '#0891B2',
      colorRgb: '8, 145, 178',
    },
  ];

  // Menu Paramètres
  settingsMenuItems: MenuItem[] = [
    {
      icon: 'settings',
      label: 'Paramètres',
      route: '/stock/parametres',
      color: '#475569',
      colorRgb: '71, 85, 105',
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
