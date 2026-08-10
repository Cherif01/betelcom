import {
  Component,
  Input,
  HostListener,
  Output,
  EventEmitter,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../services/public/public-service.service';
import { ServiceAutoriserComponent } from '../../../portail/_modal/service-autoriser/service-autoriser.component';

interface MenuItem {
  icon: string;
  label: string;
  route: string;
  subtitle?: string;
  badge?: number | (() => number);
  exact?: boolean;
  showIf?: () => boolean;
}

interface MenuCategory {
  key: string;
  icon: string;
  title: string;
  subtitle: string;
  items: MenuItem[];
  showIf?: () => boolean;
}

@Component({
  selector: 'app-portail-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './portail-sidebar.component.html',
  styleUrl: './portail-sidebar.component.scss',
})
export class PortailSidebarComponent implements OnInit {
  @Input() isOpen = true;
  @Output() closeSidebarEvent = new EventEmitter<void>();

  isMobile = false;
  notificationLenght: number = 0;
  unreadMessagesCount: number = 0;

  _USER_AUTH_: any = {
    name: '',
    role: '',
    services: [],
  };

  private DEBUG_MODE = false;

  constructor(
    private dialog: MatDialog,
    private toastr: ToastrService,
    private service: PublicServiceService,
    private router: Router
  ) {
    this.checkScreenSize();
    this.checkUserFunction();
  }

  ngOnInit(): void {}

  get userServiceName(): string {
    return this._USER_AUTH_?.services?.[0]?.libelle ?? '';
  }

  get isDAF(): boolean {
    return this.userServiceName === 'DAF';
  }

  get canSeePaiements(): boolean {
    const services = this._USER_AUTH_?.services || [];
    const names = services.map((s: any) => (s?.libelle || '').toString().toUpperCase().trim());
    const allowed = [
      'DAF', 'DIRECTION ADMINISTRATIVE ET FINANCIERE', 'FINANCE',
      'GESTION DE CONTROLE', 'GESTION DE CONTRÔLE', 'CONTROLE DE GESTION', 'CONTRÔLE DE GESTION',
      'G. CONTROLE', 'G.CONTROLE', 'G. CONTRÔLE', 'CONTROLE', 'CONTRÔLE',
      'DIRECTEUR TECHNIQUE', 'DIRECTION TECHNIQUE', 'D. TECHNIQUE', 'D.TECHNIQUE',
      'DGA', 'DIRECTEUR GENERAL ADJOINT', 'DIRECTION GENERALE ADJOINTE',
      'DG', 'DIRECTEUR GENERAL', 'DIRECTION GENERALE', 'DIRECTION GÉNÉRALE',
    ];
    return names.some((n: string) => allowed.some(a => n.includes(a) || a.includes(n)));
  }

  get canSeeHistoriques(): boolean {
    const serviceName = this.userServiceName.toUpperCase().trim();
    const allowedServices = [
      'DG', 'DGA', 'DAF',
      'DIRECTION GENERALE', 'DIRECTION GÉNÉRALE',
      'DIRECTEUR GENERAL', 'DIRECTEUR GÉNÉRAL',
      'DIRECTION TECHNIQUE', 'D. TECHNIQUE', 'D.TECHNIQUE', 'DIRECTEUR TECHNIQUE',
      'GESTION DE CONTROLE', 'GESTION DE CONTRÔLE', 'G. CONTROLE', 'G.CONTROLE', 'G. CONTRÔLE',
      'CONTROLE', 'CONTRÔLE'
    ];
    return allowedServices.some(s =>
      serviceName.includes(s) || s.includes(serviceName)
    );
  }

  get isDGorDGA(): boolean {
    const serviceName = this.userServiceName.toUpperCase().trim();
    return ['DG', 'DGA', 'DIRECTION GENERALE', 'DIRECTION GÉNÉRALE', 'DIRECTEUR GENERAL', 'DIRECTEUR GÉNÉRAL', 'DG ADJOINT', 'DIRECTION GENERALE ADJOINTE'].includes(serviceName)
      || serviceName.startsWith('DG')
      || serviceName.includes('DIRECTION GENERAL');
  }

  checkUserFunction() {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this._USER_AUTH_ = res.data ?? { name: '', role: '', services: [] };
        this.filterMenusByRole();
        this.loadNotifications();
      },
      error: () => {},
    });
  }

  loadNotifications() {
    if (this.DEBUG_MODE) {
      this.notificationLenght = 5;
      this.updateNotificationBadge();
      return;
    }

    this.service.getall('portail', 'init-demandes/en-attente').subscribe({
      next: (res) => {
        const data = res.data || [];
        const filteredData = this.filterByServiceLevel(data);
        this.notificationLenght = filteredData.length;
        this.updateNotificationBadge();
      },
      error: () => {
        this.notificationLenght = 0;
      },
    });
  }

  private filterByServiceLevel(data: any[]): any[] {
    const userServices = this._USER_AUTH_?.services || [];
    const userServiceNames = userServices.map((srv: any) =>
      (srv.libelle || '').toUpperCase().trim()
    );

    const dgaNames = ['DGA', 'DIRECTEUR GENERAL ADJOINT'];
    const dgNames = ['DG', 'DIRECTEUR GENERAL', 'DIRECTION GENERALE'];

    return data.filter((item: any) => {
      const currentServiceName = (item.currentService?.libelle || '').toUpperCase().trim();

      if (dgaNames.includes(currentServiceName)) {
        return userServiceNames.some((name: string) => dgaNames.includes(name)) &&
               !userServiceNames.some((name: string) => dgNames.includes(name));
      }

      if (dgNames.includes(currentServiceName)) {
        return userServiceNames.some((name: string) => dgNames.includes(name));
      }

      return userServices.some((srv: any) =>
        srv.id === item.currentService?.id ||
        (srv.libelle || '').toUpperCase().trim() === currentServiceName
      );
    });
  }

  updateNotificationBadge() {
    const sourceItem = this._rhMenuItemsSource.find(
      (item) => item.label === 'Demandes'
    );
    if (sourceItem) {
      sourceItem.badge = this.notificationLenght;
    }
    const notifItem = this.rhMenuItems.find(
      (item) => item.label === 'Demandes'
    );
    if (notifItem) {
      notifItem.badge = this.notificationLenght;
    }
  }

  loadUnreadMessages() {
    this.unreadMessagesCount = 0;
    this.updateMessagesBadge();
  }

  updateMessagesBadge() {
    const messageItem = this.messagerieMenuItems.find(
      (item) => item.label === 'Messagerie'
    );
    if (messageItem) {
      messageItem.badge = this.unreadMessagesCount;
    }
  }

  getBadgeValue(badge?: number | (() => number)): number | undefined {
    if (typeof badge === 'function') {
      return badge();
    }
    return badge;
  }

  private _mainMenuItemsSource: MenuItem[] = [
    {
      icon: 'dashboard',
      label: 'Tableau de bord',
      subtitle: "Vue d'ensemble de l'activité",
      route: '/portail-admin/dashboard',
      exact: true,
    },
    {
      icon: 'person',
      label: 'Affectation',
      subtitle: 'Assigner des services',
      route: '/portail-admin/affectation-service',
      showIf: () => this.isDGorDGA,
    },
    {
      icon: 'badge',
      label: 'Fiche Employé',
      subtitle: 'Rechercher un collaborateur',
      route: '/portail-admin/recherche-employer',
      showIf: () => this.isDGorDGA,
    },
  ];

  mainMenuItems: MenuItem[] = [];
  menuCategories: MenuCategory[] = [];

  private _rhMenuItemsSource: MenuItem[] = [
    {
      icon: 'assignment',
      label: 'Demandes',
      subtitle: 'Requêtes en attente de validation',
      route: '/portail-admin/achat-process',
      badge: 0,
    },
    {
      icon: 'attach_money',
      label: 'Paiements',
      subtitle: 'Traitement des paiements',
      route: '/portail-admin/paiement-process',
      showIf: () => this.canSeePaiements,
    },
    {
      icon: 'receipt_long',
      label: 'Paiement Facture',
      subtitle: 'Factures fournisseurs',
      route: '/portail-admin/paiement-facture',
      showIf: () => this.isDAF,
    },
  ];

  rhMenuItems: MenuItem[] = [];

  messagerieMenuItems: MenuItem[] = [];

  otherMenuItems: MenuItem[] = [
    {
      icon: 'account_circle',
      label: 'Mon Profil Complet',
      subtitle: 'Informations personnelles',
      route: '/portail-admin/mon-profil-complet',
    },
    {
      icon: 'help',
      label: 'Aide & Support',
      subtitle: "Besoin d'assistance ?",
      route: '/portail-admin/support',
    },
  ];

  private buildMenuCategories(): void {
    const showAutres = this._USER_AUTH_?.role !== 'utilisateur';

    const raw: MenuCategory[] = [
      {
        key: 'principal',
        icon: 'space_dashboard',
        title: 'Principal',
        subtitle: 'Accès rapides',
        items: this.mainMenuItems,
      },
      {
        key: 'operation',
        icon: 'work',
        title: 'Opérations',
        subtitle: 'Traitement des dossiers',
        items: this.rhMenuItems,
      },
      {
        key: 'communication',
        icon: 'forum',
        title: 'Communication',
        subtitle: 'Échanges internes',
        items: this.messagerieMenuItems,
      },
    ];

    if (showAutres) {
      raw.push({
        key: 'autres',
        icon: 'more_horiz',
        title: 'Autres',
        subtitle: 'Compte et assistance',
        items: this.otherMenuItems,
      });
    }

    this.menuCategories = raw.filter((cat) => cat.items.length > 0);
  }

  filterMenusByRole() {
    this.mainMenuItems = this._mainMenuItemsSource.filter((item) => {
      if (item.showIf) return item.showIf();
      return true;
    });
    this.rhMenuItems = this._rhMenuItemsSource.filter((item) => {
      if (item.showIf) return item.showIf();
      return true;
    });
    this.buildMenuCategories();
  }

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

  createService() {
    const popup = this.dialog.open(ServiceAutoriserComponent, {
      width: '480px',
      disableClose: true,
    });

    popup.afterClosed().subscribe((result) => {
      if (result) {
        this.service.create('settings', 'services', result).subscribe((res) => {
          this.toastr.info(res.message);
        });
      }
    });
  }
}
