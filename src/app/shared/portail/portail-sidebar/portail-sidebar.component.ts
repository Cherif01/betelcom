import {
  Component,
  Input,
  HostListener,
  Output,
  EventEmitter,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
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
export class PortailSidebarComponent {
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

  // 🧪 MODE DEBUG (mettre à false en production)
  private DEBUG_MODE = false;

  constructor(
    private dialog: MatDialog,
    private toastr: ToastrService,
    private service: PublicServiceService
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

  // Peut voir le menu Paiements : uniquement DAF
  get canSeePaiements(): boolean {
    return this.userServiceName === 'DAF';
  }

  // Historiques accessible à tous - le backend filtre par session
  get canSeeHistoriques(): boolean {
    return true;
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
        console.log('🔐 USER INFO : ', res.data);
        console.log('📋 Service Name : ', res.data?.services?.[0]?.libelle);
        console.log('✅ isDGorDGA : ', ['DG', 'DGA'].includes((res.data?.services?.[0]?.libelle || '').toUpperCase().trim()));
        this._USER_AUTH_ = res.data ?? { name: '', role: '', services: [] };
        this.filterMenusByRole();
        this.loadNotifications();
        this.loadUnreadMessages();
      },
      error: (err) => console.log('❌ Auth Error:', err),
    });
  }

  /**
   * Charge le nombre de demandes en attente
   */
  loadNotifications() {
    // 🧪 MODE DEBUG: Simuler des données
    if (this.DEBUG_MODE) {
      // console.log('🧪 MODE DEBUG: Simulation de 5 demandes en attente');
      this.notificationLenght = 5;
      this.updateNotificationBadge();
      return;
    }

    // MODE PRODUCTION: Vraie API
    this.service.getall('portail', 'init-demandes/en-attente').subscribe({
      next: (res) => {
        // console.log('✅ EN ATTENTE : ', res);
        // console.log('📊 Nombre de demandes:', res.data?.length || 0);

        this.notificationLenght = res.data?.length || 0;
        this.updateNotificationBadge();
      },
      error: (err) => {
        // console.error('❌ Erreur chargement notifications:', err);
        this.notificationLenght = 0;
      },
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
   */
  loadUnreadMessages() {
    // 🧪 MODE DEBUG: Simuler des données
    if (this.DEBUG_MODE) {
      this.unreadMessagesCount = 3;
      this.updateMessagesBadge();
      return;
    }

    // MODE PRODUCTION: Vraie API
    this.service.getall('messagerie', 'messages/non-lus').subscribe({
      next: (res) => {
        this.unreadMessagesCount = res.data?.length || 0;
        this.updateMessagesBadge();
      },
      error: (err) => {
        // console.error('❌ Erreur chargement messages non lus:', err);
        this.unreadMessagesCount = 0;
      },
    });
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
      icon: 'history',
      label: 'Historiques',
      route: '/portail-admin/historique',
      showIf: () => this.canSeeHistoriques,
    },
  ];

  // ⭐ MENU RH (filtré)
  rhMenuItems: MenuItem[] = [];

  // ⭐ MENU MESSAGERIE (Style WhatsApp Web - Interface unique)
  messagerieMenuItems: MenuItem[] = [
    {
      icon: 'chat',
      label: 'Messagerie',
      route: '/portail-admin/messagerie',
      badge: 0, // Sera mis à jour dynamiquement avec les messages non lus
    },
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
