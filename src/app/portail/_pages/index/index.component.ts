import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { StartAchatComponent } from '../../_modal/start-achat/start-achat.component';
import { NotificationRealtimeService } from '../../_service/NotificationRealtime/notification-realtime.service';
import { Subject, forkJoin, interval } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

interface StatCard {
  icon: string;
  label: string;
  value: number;
  description: string;
  color: string;
  bgColor: string;
  route?: string;
}

interface RecentDemande {
  id: number;
  reference: string;
  type: string;
  typeDoc: string;
  status: string;
  etat: string;
  isPaid: number;
  date: string;
  montant: number;
  service: string;
}

@Component({
  selector: 'app-index',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterModule],
  templateUrl: './index.component.html',
  styleUrl: './index.component.scss',
})
export class IndexComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  // User info
  currentUser: any = null;
  userServiceName: string = '';
  greeting: string = '';
  isServiceAchat = false;

  // Loading
  loading = true;

  // Stats principales
  statsMain: StatCard[] = [];
  statsPaiement: StatCard[] = [];

  // Alertes
  alerts: { type: 'success' | 'warning' | 'danger' | 'info'; message: string }[] = [];

  // Compteurs détaillés
  counts = {
    // Mes demandes
    mesDemandes: 0,
    mesBrouillons: 0,
    mesEnvoyees: 0,
    mesValidees: 0,
    mesRejetees: 0,
    // Boîte de réception
    enAttente: 0,
    // Par type
    achats: 0,
    requisitions: 0,
    // Paiements
    enAttentePaiement: 0,
    paiementsConfirmes: 0,
    paiementsEffectues: 0,
    // Montants
    totalMontant: 0,
    montantPaye: 0,
    montantEnAttente: 0,
  };

  // Recent demandes
  recentDemandes: RecentDemande[] = [];

  // Quick actions
  quickActions = [
    {
      icon: 'shopping_cart',
      label: 'Demande Achat',
      color: '#0d6efd',
      action: 'new-achat',
    },
    {
      icon: 'receipt_long',
      label: 'Réquisition',
      color: '#dc3545',
      action: 'new-requisition',
    },
    {
      icon: 'folder',
      label: 'Mes Demandes',
      color: '#6c757d',
      route: '/portail-admin/achat-process',
    },
  ];

  constructor(
    private service: PublicServiceService,
    private dialog: MatDialog,
    private router: Router,
    private notificationService: NotificationRealtimeService
  ) {
    this.setGreeting();
  }

  ngOnInit(): void {
    this.loadUserInfo();
    this.setupAutoRefresh();
    this.listenToNotifications();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setGreeting(): void {
    const hour = new Date().getHours();
    if (hour < 12) {
      this.greeting = 'Bonjour';
    } else if (hour < 18) {
      this.greeting = 'Bon après-midi';
    } else {
      this.greeting = 'Bonsoir';
    }
  }

  private loadUserInfo(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.currentUser = res.data;
        this.userServiceName = this.currentUser?.services?.[0]?.libelle || 'Service';
        this.isServiceAchat = this.currentUser?.services?.some(
          (s: any) => s.libelle?.toUpperCase().includes('ACHAT')
        );
        this.loadDashboardData();
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  private loadDashboardData(): void {
    this.loading = true;

    forkJoin({
      mesDemandes: this.service.getall('portail', 'init-demandes'),
      enAttente: this.service.getall('portail', 'init-demandes/en-attente'),
    }).subscribe({
      next: (results: any) => {
        const mesDemandes = results.mesDemandes?.data || [];
        // Filtrer les demandes en attente selon le niveau DGA/DG
        const enAttente = this.filterByServiceLevel(results.enAttente?.data || []);

        this.processData(mesDemandes, enAttente);
        this.buildStats();
        this.buildAlerts();
        this.buildRecentDemandes([...mesDemandes, ...enAttente]);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.buildStats();
      },
    });
  }

  /**
   * Filtre les demandes selon le niveau de service DGA/DG
   */
  private filterByServiceLevel(data: any[]): any[] {
    const userServices = this.currentUser?.services || [];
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

  private processData(mesDemandes: any[], enAttente: any[]): void {
    // Reset counts
    this.counts = {
      mesDemandes: mesDemandes.length,
      mesBrouillons: 0,
      mesEnvoyees: 0,
      mesValidees: 0,
      mesRejetees: 0,
      enAttente: enAttente.length,
      achats: 0,
      requisitions: 0,
      enAttentePaiement: 0,
      paiementsConfirmes: 0,
      paiementsEffectues: 0,
      totalMontant: 0,
      montantPaye: 0,
      montantEnAttente: 0,
    };

    // Process mes demandes
    mesDemandes.forEach((d: any) => {
      // Par statut
      if (d.status === 'draft') {
        this.counts.mesBrouillons++;
      } else if (d.status === 'soumis') {
        this.counts.mesEnvoyees++;
      }

      // Par état
      if (d.etat === 'valider') {
        this.counts.mesValidees++;
      } else if (d.etat === 'rejeter') {
        this.counts.mesRejetees++;
      }

      // Par type
      if (d.type_demande === 'ACHAT') {
        this.counts.achats++;
      } else if (d.type_demande === 'REQUISITION') {
        this.counts.requisitions++;
      }

      // Paiements
      if (d.is_paid === 0 && d.etat === 'valider') {
        this.counts.enAttentePaiement++;
        this.counts.montantEnAttente += this.getMontant(d);
      } else if (d.is_paid === 1) {
        this.counts.paiementsConfirmes++;
      } else if (d.is_paid === 2) {
        this.counts.paiementsEffectues++;
        this.counts.montantPaye += this.getMontant(d);
      }

      // Total montant
      this.counts.totalMontant += this.getMontant(d);
    });

    // Ajouter les demandes en attente au compteur total si elles ne sont pas dans mesDemandes
    enAttente.forEach((d: any) => {
      const exists = mesDemandes.some((m: any) => m.id === d.id);
      if (!exists) {
        if (d.type_demande === 'ACHAT') {
          this.counts.achats++;
        } else if (d.type_demande === 'REQUISITION') {
          this.counts.requisitions++;
        }
      }
    });
  }

  private getMontant(demande: any): number {
    if (demande.details && Array.isArray(demande.details)) {
      return demande.details.reduce((sum: number, d: any) => {
        const prix = parseFloat(d.unit_price || d.prix_unitaire || 0);
        const nombre = parseInt(d.nombre || 1, 10);
        return sum + (prix * nombre);
      }, 0);
    }
    return demande.total_brut || demande.montant || 0;
  }

  private buildStats(): void {
    // Stats principales
    this.statsMain = [
      {
        icon: 'inbox',
        label: 'En attente',
        value: this.counts.enAttente,
        description: 'Demandes à traiter',
        color: '#f59e0b',
        bgColor: '#fef3c7',
        route: '/portail-admin/achat-process',
      },
      {
        icon: 'send',
        label: 'Envoyées',
        value: this.counts.mesEnvoyees,
        description: 'En cours de validation',
        color: '#3b82f6',
        bgColor: '#dbeafe',
        route: '/portail-admin/achat-process',
      },
      {
        icon: 'check_circle',
        label: 'Validées',
        value: this.counts.mesValidees,
        description: 'Demandes approuvées',
        color: '#10b981',
        bgColor: '#d1fae5',
        route: '/portail-admin/achat-process',
      },
      {
        icon: 'cancel',
        label: 'Rejetées',
        value: this.counts.mesRejetees,
        description: 'À reprendre',
        color: '#ef4444',
        bgColor: '#fee2e2',
        route: '/portail-admin/achat-process',
      },
      {
        icon: 'edit_note',
        label: 'Brouillons',
        value: this.counts.mesBrouillons,
        description: 'Non soumises',
        color: '#6b7280',
        bgColor: '#f3f4f6',
        route: '/portail-admin/achat-process',
      },
      {
        icon: 'folder',
        label: 'Total',
        value: this.counts.mesDemandes,
        description: 'Toutes mes demandes',
        color: '#8b5cf6',
        bgColor: '#ede9fe',
        route: '/portail-admin/achat-process',
      },
    ];

    // Stats paiement
    this.statsPaiement = [
      {
        icon: 'hourglass_top',
        label: 'En attente',
        value: this.counts.enAttentePaiement,
        description: this.formatMontant(this.counts.montantEnAttente),
        color: '#f59e0b',
        bgColor: '#fef3c7',
        route: '/portail-admin/paiement-process',
      },
      {
        icon: 'verified',
        label: 'Confirmés',
        value: this.counts.paiementsConfirmes,
        description: 'Prêts à payer',
        color: '#3b82f6',
        bgColor: '#dbeafe',
        route: '/portail-admin/paiement-process',
      },
      {
        icon: 'payments',
        label: 'Payés',
        value: this.counts.paiementsEffectues,
        description: this.formatMontant(this.counts.montantPaye),
        color: '#10b981',
        bgColor: '#d1fae5',
        route: '/portail-admin/paiement-process',
      },
    ];
  }

  private buildAlerts(): void {
    this.alerts = [];

    // Demandes en attente de traitement
    if (this.counts.enAttente > 0) {
      this.alerts.push({
        type: 'warning',
        message: `Vous avez ${this.counts.enAttente} demande(s) en attente de traitement. Veuillez les examiner.`
      });
    }

    // Demandes rejetées à corriger
    if (this.counts.mesRejetees > 0) {
      this.alerts.push({
        type: 'danger',
        message: `${this.counts.mesRejetees} demande(s) ont été rejetées. Consultez les motifs et soumettez à nouveau.`
      });
    }

    // Brouillons non soumis
    if (this.counts.mesBrouillons > 0) {
      this.alerts.push({
        type: 'info',
        message: `Vous avez ${this.counts.mesBrouillons} brouillon(s) non soumis. N'oubliez pas de les finaliser.`
      });
    }

    // Paiements en attente
    if (this.counts.enAttentePaiement > 0) {
      this.alerts.push({
        type: 'info',
        message: `${this.counts.enAttentePaiement} demande(s) validée(s) en attente de paiement (${this.formatMontant(this.counts.montantEnAttente)}).`
      });
    }

    // Message de succès si tout va bien
    if (this.counts.mesValidees > 0 && this.counts.mesRejetees === 0 && this.counts.enAttente === 0) {
      this.alerts.push({
        type: 'success',
        message: `Excellent ! ${this.counts.mesValidees} demande(s) validée(s). Votre workflow fonctionne bien.`
      });
    }

    // Aucune demande
    if (this.counts.mesDemandes === 0 && this.counts.enAttente === 0) {
      this.alerts.push({
        type: 'info',
        message: 'Aucune demande pour le moment. Cliquez sur "Nouvelle Demande" pour commencer.'
      });
    }
  }

  private buildRecentDemandes(demandes: any[]): void {
    // Dédupliquer par ID
    const uniqueDemandes = demandes.reduce((acc: any[], d: any) => {
      if (!acc.some((item: any) => item.id === d.id)) {
        acc.push(d);
      }
      return acc;
    }, []);

    this.recentDemandes = uniqueDemandes
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 8)
      .map((d) => ({
        id: d.id,
        reference: d.reference || 'N/A',
        type: d.type_demande || 'ACHAT',
        typeDoc: d.type_doc || d.type_demande || 'ACHAT',
        status: d.status || 'draft',
        etat: d.etat || 'encours',
        isPaid: d.is_paid || 0,
        date: this.formatDate(d.created_at),
        montant: this.getMontant(d),
        service: d.currentService?.libelle || '-',
      }));
  }

  private setupAutoRefresh(): void {
    interval(120000) // Refresh every 2 minutes
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.loadDashboardData();
      });
  }

  private listenToNotifications(): void {
    this.notificationService.onNewNotification
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.loadDashboardData();
      });
  }

  // Helpers
  formatMontant(montant: number): string {
    if (!montant) return '0 GNF';
    return new Intl.NumberFormat('fr-GN').format(montant) + ' GNF';
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  getStatusLabel(demande: RecentDemande): string {
    if (demande.isPaid === 2) return 'Payé';
    if (demande.isPaid === 1) return 'Confirmé';
    if (demande.etat === 'valider') return 'Validé';
    if (demande.etat === 'rejeter') return 'Rejeté';
    if (demande.etat === 'accepter') return 'Accepté';
    if (demande.status === 'soumis') return 'En cours';
    if (demande.status === 'draft') return 'Brouillon';
    return 'En attente';
  }

  getStatusClass(demande: RecentDemande): string {
    if (demande.isPaid === 2) return 'status-paid';
    if (demande.isPaid === 1) return 'status-confirmed';
    if (demande.etat === 'valider') return 'status-validated';
    if (demande.etat === 'rejeter') return 'status-rejected';
    if (demande.etat === 'accepter') return 'status-accepted';
    if (demande.status === 'soumis') return 'status-progress';
    if (demande.status === 'draft') return 'status-draft';
    return 'status-pending';
  }

  getTypeIcon(type: string): string {
    return type === 'REQUISITION' ? 'receipt_long' : 'shopping_cart';
  }

  // Actions
  onQuickAction(action: any): void {
    if (action.action === 'new-achat') {
      this.openNewDemande('ACHAT');
    } else if (action.action === 'new-requisition') {
      this.openNewDemande('REQUISITION');
    } else if (action.route) {
      this.router.navigate([action.route]);
    }
  }

  openNewDemande(type: string): void {
    if (type === 'ACHAT' && this.isServiceAchat) {
      return;
    }

    const popup = this.dialog.open(StartAchatComponent, {
      width: '1200px',
      maxWidth: '1400px',
      height: 'auto',
      maxHeight: '90vh',
      data: { type: type, mode: 'create' },
    });

    popup.afterClosed().subscribe((result) => {
      if (result) {
        this.loadDashboardData();
      }
    });
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  refresh(): void {
    this.loadDashboardData();
  }
}
