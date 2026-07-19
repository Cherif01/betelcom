import {
  Component,
  Input,
  HostListener,
  Output,
  EventEmitter,
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../services/public/public-service.service';
import { ServiceAutoriserComponent } from '../../../portail/_modal/service-autoriser/service-autoriser.component';

// ⭐ Interface
interface MenuItem {
  icon: string;
  label: string;
  route: string;
  badge?: number | (() => number);
  exact?: boolean;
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

  expandedSections: Set<string> = new Set();

  isSectionExpanded(key: string): boolean {
    return this.expandedSections.has(key);
  }

  toggleSection(key: string): void {
    if (this.expandedSections.has(key)) {
      this.expandedSections.delete(key);
    } else {
      this.expandedSections.clear();
      this.expandedSections.add(key);
    }
  }

  private getSectionForRoute(url: string): string | null {
    const sections: { key: string; items: MenuItem[] }[] = [
      { key: 'principal', items: this._mainMenuItemsSource },
      { key: 'operation', items: this._rhMenuItemsSource },
      { key: 'communication', items: this.messagerieMenuItems },
      { key: 'autres', items: this.otherMenuItems },
    ];
    for (const section of sections) {
      if (section.items.some((item) => url.startsWith(item.route))) {
        return section.key;
      }
    }
    return null;
  }

  private syncSectionWithRoute(url: string): void {
    const key = this.getSectionForRoute(url);
    this.expandedSections.clear();
    if (key) this.expandedSections.add(key);
    else this.expandedSections.add('principal');
  }

  ngOnInit(): void {
    this.syncSectionWithRoute(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.syncSectionWithRoute(e.urlAfterRedirects || e.url));
  }

  _USER_AUTH_: any = {
    name: '',
    role: '',
    services: [],
  };

  // 🧪 MODE DEBUG (mettre à false en production)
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

  get userServiceName(): string {
    return this._USER_AUTH_?.services?.[0]?.libelle ?? '';
  }

  get isDAF(): boolean {
    return this.userServiceName === 'DAF';
  }

  // Peut voir le menu Paiements : DAF (initiation), Contrôle de gestion, Directeur technique, DGA, DG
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

  // Historiques accessible uniquement à DG, DGA, DAF, Direction Technique, Gestion de Contrôle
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

  // Peut voir le menu Affectation et Fiche Employé : uniquement DG et DGA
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
        // Messagerie désactivée pour le moment
        // this.loadUnreadMessages();
      },
      error: () => {},
    });
  }

  /**
   * Charge le nombre de demandes en attente
   */
  loadNotifications() {
    // 🧪 MODE DEBUG: Simuler des données
    if (this.DEBUG_MODE) {
      this.notificationLenght = 5;
      this.updateNotificationBadge();
      return;
    }

    // MODE PRODUCTION: Vraie API
    this.service.getall('portail', 'init-demandes/en-attente').subscribe({
      next: (res) => {
        const data = res.data || [];
        // Filtrer selon le niveau de service (DGA/DG)
        const filteredData = this.filterByServiceLevel(data);
        this.notificationLenght = filteredData.length;
        this.updateNotificationBadge();
      },
      error: () => {
        this.notificationLenght = 0;
      },
    });
  }

  /**
   * Filtre les demandes selon le niveau de service DGA/DG
   */
  private filterByServiceLevel(data: any[]): any[] {
    const userServices = this._USER_AUTH_?.services || [];
    const userServiceNames = userServices.map((srv: any) =>
      (srv.libelle || '').toUpperCase().trim()
    );

    const dgaNames = ['DGA', 'DIRECTEUR GENERAL ADJOINT'];
    const dgNames = ['DG', 'DIRECTEUR GENERAL', 'DIRECTION GENERALE'];

    return data.filter((item: any) => {
      const currentServiceName = (item.currentService?.libelle || '').toUpperCase().trim();

      // Si la demande est au niveau DGA
      if (dgaNames.includes(currentServiceName)) {
        // Seuls les utilisateurs DGA peuvent voir (pas DG)
        return userServiceNames.some((name: string) => dgaNames.includes(name)) &&
               !userServiceNames.some((name: string) => dgNames.includes(name));
      }

      // Si la demande est au niveau DG
      if (dgNames.includes(currentServiceName)) {
        return userServiceNames.some((name: string) => dgNames.includes(name));
      }

      // Pour les autres services, vérification par ID ou par nom
      return userServices.some((srv: any) =>
        srv.id === item.currentService?.id ||
        (srv.libelle || '').toUpperCase().trim() === currentServiceName
      );
    });
  }

  /**
   * Met à jour le badge de notifications dans le menu
   */
  updateNotificationBadge() {
    // Met à jour dans la source pour que le filtrage conserve la valeur
    const sourceItem = this._rhMenuItemsSource.find(
      (item) => item.label === 'Demandes'
    );
    if (sourceItem) {
      sourceItem.badge = this.notificationLenght;
    }
    // Met aussi à jour l'item filtré s'il existe
    const notifItem = this.rhMenuItems.find(
      (item) => item.label === 'Demandes'
    );
    if (notifItem) {
      notifItem.badge = this.notificationLenght;
    }
  }

  /**
   * Charge le nombre de messages non lus
   * TODO: Activer quand l'endpoint sera disponible
   */
  loadUnreadMessages() {
    // Endpoint non disponible pour le moment
    this.unreadMessagesCount = 0;
    this.updateMessagesBadge();
  }

  /**
   * Met à jour le badge de messages dans le menu
   */
  updateMessagesBadge() {
    const messageItem = this.messagerieMenuItems.find(
      (item) => item.label === 'Messagerie'
    );
    if (messageItem) {
      messageItem.badge = this.unreadMessagesCount;
    }
  }

  /**
   * Helper pour obtenir la valeur du badge
   */
  getBadgeValue(badge?: number | (() => number)): number | undefined {
    if (typeof badge === 'function') {
      return badge();
    }
    return badge;
  }

  // ⭐ MENU PRINCIPAL (source)
  private _mainMenuItemsSource: MenuItem[] = [
    {
      icon: 'dashboard',
      label: 'Tableau de bord',
      route: '/portail-admin/dashboard',
      exact: true,
    },
    {
      icon: 'person',
      label: 'Affectation',
      route: '/portail-admin/affectation-service',
      showIf: () => this.isDGorDGA,
    },
    {
      icon: 'badge',
      label: 'Fiche Employé',
      route: '/portail-admin/recherche-employer',
      showIf: () => this.isDGorDGA,
    },
  ];

  // ⭐ MENU PRINCIPAL (filtré)
  mainMenuItems: MenuItem[] = [];

  // ⭐ MENU RH (source)
  private _rhMenuItemsSource: MenuItem[] = [
    {
      icon: 'assignment',
      label: 'Demandes',
      route: '/portail-admin/achat-process',
      badge: 0,
    },
    {
      icon: 'attach_money',
      label: 'Paiements',
      route: '/portail-admin/paiement-process',
      showIf: () => this.canSeePaiements,
    },
    {
      icon: 'receipt_long',
      label: 'Paiement Facture',
      route: '/portail-admin/paiement-facture',
      showIf: () => this.isDAF,
    },
    // Historiques : masqué (composant plus utilisé, tout est centralisé dans Paiements)
    // {
    //   icon: 'history',
    //   label: 'Historiques',
    //   route: '/portail-admin/historique',
    //   showIf: () => this.canSeeHistoriques,
    // },
  ];

  // ⭐ MENU RH (filtré)
  rhMenuItems: MenuItem[] = [];

  // ⭐ MENU MESSAGERIE (Désactivé pour le moment)
  messagerieMenuItems: MenuItem[] = [
    // {
    //   icon: 'chat',
    //   label: 'Messagerie',
    //   route: '/portail-admin/messagerie',
    //   badge: 0,
    // },
  ];

  // ⭐ AUTRES MENUS
  otherMenuItems: MenuItem[] = [
    {
      icon: 'account_circle',
      label: 'Mon Profil Complet',
      route: '/portail-admin/mon-profil-complet',
    },
    {
      icon: 'help',
      label: 'Aide & Support',
      route: '/portail-admin/support',
    },
  ];

  filterMenusByRole() {
    this.mainMenuItems = this._mainMenuItemsSource.filter((item) => {
      if (item.showIf) return item.showIf();
      return true;
    });
    this.rhMenuItems = this._rhMenuItemsSource.filter((item) => {
      if (item.showIf) return item.showIf();
      return true;
    });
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
