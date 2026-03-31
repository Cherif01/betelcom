import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { AuthServiceService } from '../../admin/services/auth/auth-service.service';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

interface MenuItem {
  label: string;
  icon: string;
  route?: string;
  badge?: number;
  children?: MenuItem[];
  expanded?: boolean;
  iconClass?: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent implements OnInit {
  @Input() collapsed = false;
  @Input() mobileOpen = false;
  @Output() collapsedChange = new EventEmitter<boolean>();
  @Output() closeMobile = new EventEmitter<void>();

  infoUser: any = {
    name: '',
    email: '',
    role: '',
    image: 'https://i.pravatar.cc/100',
  };

  menuItems: MenuItem[] = [
    {
      label: 'Tableau de bord',
      icon: 'dashboard',
      route: '/sgrh/dashboard',
      iconClass: 'dashboard',
    },
    {
      label: 'Gestion Employ\u00e9s',
      icon: 'groups',
      route: '/sgrh/hr-employees',
      iconClass: 'employees',
    },
    {
      label: 'Gestion Pr\u00e9sences',
      icon: 'schedule',
      iconClass: 'attendance',
      expanded: false,
      children: [
        {
          label: 'Scanner QR Code',
          icon: 'qr_code_scanner',
          route: '/sgrh/time-attendance',
        },
        {
          label: 'Pr\u00e9sences du jour',
          icon: 'event_available',
          route: '/sgrh/list-time-attendance',
        },
      ],
    },
    {
      label: 'Commissions',
      icon: 'directions_walk',
      route: '/sgrh/list-commission',
      iconClass: 'commission',
    },
    {
      label: 'Contrats',
      icon: 'description',
      route: '/sgrh/hr-contracts',
      iconClass: 'contracts',
    },
    {
      label: 'Cong\u00e9s',
      icon: 'beach_access',
      route: '/sgrh/time-leave',
      iconClass: 'leaves',
    },
    {
      label: 'Gestion Salaires',
      icon: 'payments',
      route: '/sgrh/payroll-payslips',
      iconClass: 'payroll',
    },
    {
      label: 'Op\u00e9rations RH',
      icon: 'work',
      iconClass: 'operations',
      expanded: false,
      children: [
        { label: 'Formations', icon: 'school', route: '/sgrh/hr-training' },
        { label: 'Sanctions', icon: 'gavel', route: '/sgrh/hr-sanctions' },
        { label: 'Projets', icon: 'folder_open', route: '/sgrh/hr-projects' },
        // { label: 'Performances', icon: 'star_rate', route: '/sgrh/perf-reviews' },
      ],
    },
    {
      label: 'Param\u00e8tres',
      icon: 'settings',
      iconClass: 'settings',
      expanded: false,
      children: [
        {
          label: 'D\u00e9partements',
          icon: 'corporate_fare',
          route: '/sgrh/settings/department',
        },
        { label: 'Fonctions', icon: 'badge', route: '/sgrh/settings/postes' },
        { label: 'Statuts', icon: 'label', route: '/sgrh/settings/status' },
        {
          label: 'Utilisateurs',
          icon: 'admin_panel_settings',
          route: '/sgrh/admin-users',
        },
        {
          label: 'Types sanctions',
          icon: 'report',
          route: '/sgrh/settings/sanctions',
        },
        {
          label: 'Configuration',
          icon: 'tune',
          route: '/sgrh/settings/global',
        },
      ],
    },
    {
      label: 'Configuration',
      icon: 'settings_applications',
      route: '/sgrh/account/settings',
      iconClass: 'config',
    },
  ];

  constructor(
    private authService: AuthServiceService,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadUserInfo();
  }

  loadUserInfo() {
    if (localStorage.getItem('token')) {
      this.authService.getList('auth', 'users/auth').subscribe({
        next: (res: any) => {
          this.infoUser = res.data || this.infoUser;
        },
        error: (err) => console.error('Erreur chargement utilisateur:', err),
      });
    }
  }

  toggleSubmenu(item: MenuItem) {
    if (item.children) {
      item.expanded = !item.expanded;
      this.menuItems.forEach((menu) => {
        if (menu !== item && menu.children) {
          menu.expanded = false;
        }
      });
    }
  }

  toggleCollapse() {
    this.collapsedChange.emit(!this.collapsed);
  }

  onMobileClose() {
    this.closeMobile.emit();
  }

  logout() {
    localStorage.clear(); // Vider tout le cache localStorage
    sessionStorage.clear(); // Vider tout le cache sessionStorage
    this.router.navigate(['/auth']);
  }
}
