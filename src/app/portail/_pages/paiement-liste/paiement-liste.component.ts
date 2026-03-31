import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { PayementDialogComponent } from '../../_modal/payement-dialog/payement-dialog.component';
import { ViewRequisitionComponent } from '../../_modal/view-requisition/view-requisition.component';
import { ViewDetailDemandeComponent } from '../../_modal/view-detail-demande/view-detail-demande.component';

interface DemandeUnpaid {
  id: number;
  reference: string;
  description: string;
  type_demande?: string;
  createdBy?: any;
  created_at: string;
  total_brut: number;
  montant_total?: number;
  status: string;
  details?: any[];
}

interface TypeStats {
  type: string;
  count: number;
  montant: number;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-paiement-liste',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './paiement-liste.component.html',
  styleUrl: './paiement-liste.component.scss',
})
export class PaiementListeComponent implements OnInit {
  demandes: DemandeUnpaid[] = [];
  filteredDemandes: DemandeUnpaid[] = [];
  isLoading = false;
  searchText = '';

  // Utilisateur connecté
  currentUser: any = null;
  userService: string = '';

  // Services autorisés à initier le paiement (DAF uniquement)
  private readonly authorizedServices: string[] = [
    'DAF',
    'DIRECTION ADMINISTRATIVE ET FINANCIERE',
    'FINANCE',
  ];

  // Sélection
  selection = new SelectionModel<DemandeUnpaid>(true, []);

  // Colonnes du tableau
  displayedColumns: string[] = [
    'select',
    'reference',
    'description',
    'type',
    'demandeur',
    'date',
    'montant',
    'actions',
  ];

  // Stats générales
  stats = {
    total: 0,
    selected: 0,
    montantTotal: 0,
    montantSelected: 0,
  };

  // Stats par type (toutes les demandes)
  statsByType: TypeStats[] = [];

  // Stats par type (sélectionnées uniquement)
  selectedStatsByType: TypeStats[] = [];

  constructor(
    private service: PublicServiceService,
    private dialog: MatDialog,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.loadCurrentUser();
    this.loadDemandes();
    this.selection.changed.subscribe(() => {
      this.updateStats();
      this.updateSelectedStatsByType();
    });
  }

  // Charger l'utilisateur connecté
  loadCurrentUser(): void {
    const userData =
      localStorage.getItem('user') || localStorage.getItem('currentUser');
    if (userData) {
      try {
        this.currentUser = JSON.parse(userData);
        this.userService = (
          this.currentUser?.service?.libelle ||
          this.currentUser?.service?.name ||
          this.currentUser?.service ||
          this.currentUser?.department?.name ||
          ''
        )
          .toString()
          .toUpperCase();
      } catch (e) {
        console.error('Erreur parsing user:', e);
      }
    }
  }

  // Vérifier si l'utilisateur peut initier le paiement (DAF uniquement)
  canInitiatePayment(): boolean {
    return this.authorizedServices.some(
      (service) =>
        this.userService.includes(service) || service.includes(this.userService)
    );
  }

  // Message si l'utilisateur n'est pas autorisé
  getUnauthorizedMessage(): string {
    return 'Seul le DAF est autorisé à initier le paiement des demandes.';
  }

  loadDemandes(): void {
    this.isLoading = true;
    this.service.getall('portail', 'init-demandes/unpaid/demandes').subscribe({
      next: (res: any) => {
        // console.log('RES : ', res.data);
        if (res.status === 1 && res.data) {
          this.demandes = res.data;
          this.filteredDemandes = [...this.demandes];
          this.updateStats();
          this.updateStatsByType();
        } else {
          this.toastr.info('Aucune demande en attente de paiement');
        }
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Erreur chargement:', err);
        this.toastr.error('Impossible de charger les demandes');
        this.isLoading = false;
      },
    });
  }

  // ============================================
  // SÉLECTION
  // ============================================

  isAllSelected(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredDemandes.length;
    return numSelected === numRows && numRows > 0;
  }

  masterToggle(): void {
    if (this.isAllSelected()) {
      this.selection.clear();
    } else {
      this.filteredDemandes.forEach((row) => this.selection.select(row));
    }
  }

  toggleSelection(row: DemandeUnpaid): void {
    this.selection.toggle(row);
  }

  // ============================================
  // RECHERCHE ET FILTRAGE
  // ============================================

  applyFilter(): void {
    const search = this.searchText.toLowerCase().trim();
    if (!search) {
      this.filteredDemandes = [...this.demandes];
    } else {
      this.filteredDemandes = this.demandes.filter(
        (d) =>
          d.reference?.toLowerCase().includes(search) ||
          d.description?.toLowerCase().includes(search) ||
          d.type_demande?.toLowerCase().includes(search) ||
          d.createdBy?.name?.toLowerCase().includes(search)
      );
    }
    // Réinitialiser la sélection si des éléments disparaissent
    const newSelection = this.selection.selected.filter((s) =>
      this.filteredDemandes.includes(s)
    );
    this.selection.clear();
    newSelection.forEach((s) => this.selection.select(s));
  }

  clearSearch(): void {
    this.searchText = '';
    this.applyFilter();
  }

  // ============================================
  // STATISTIQUES
  // ============================================

  updateStats(): void {
    this.stats.total = this.demandes.length;
    this.stats.selected = this.selection.selected.length;
    this.stats.montantTotal = this.demandes.reduce(
      (sum, d) => sum + Number(d.total_brut || d.montant_total || 0),
      0
    );
    this.stats.montantSelected = this.selection.selected.reduce(
      (sum, d) => sum + Number(d.total_brut || d.montant_total || 0),
      0
    );
  }

  /**
   * Calcule les stats par type pour toutes les demandes
   */
  updateStatsByType(): void {
    const typeMap = new Map<string, { count: number; montant: number }>();

    this.demandes.forEach((d) => {
      const type = d.type_demande || 'AUTRE';
      const montant = Number(d.total_brut || d.montant_total || 0);

      if (typeMap.has(type)) {
        const existing = typeMap.get(type)!;
        existing.count++;
        existing.montant += montant;
      } else {
        typeMap.set(type, { count: 1, montant: montant });
      }
    });

    this.statsByType = Array.from(typeMap.entries()).map(([type, data]) => ({
      type,
      count: data.count,
      montant: data.montant,
      icon: this.getTypeIcon(type),
      color: this.getTypeColor(type),
    }));
  }

  /**
   * Calcule les stats par type pour les demandes sélectionnées
   */
  updateSelectedStatsByType(): void {
    const typeMap = new Map<string, { count: number; montant: number }>();

    this.selection.selected.forEach((d) => {
      const type = d.type_demande || 'AUTRE';
      const montant = Number(d.total_brut || d.montant_total || 0);

      if (typeMap.has(type)) {
        const existing = typeMap.get(type)!;
        existing.count++;
        existing.montant += montant;
      } else {
        typeMap.set(type, { count: 1, montant: montant });
      }
    });

    this.selectedStatsByType = Array.from(typeMap.entries()).map(
      ([type, data]) => ({
        type,
        count: data.count,
        montant: data.montant,
        icon: this.getTypeIcon(type),
        color: this.getTypeColor(type),
      })
    );
  }

  /**
   * Retourne l'icône selon le type
   */
  getTypeIcon(type: string): string {
    const icons: { [key: string]: string } = {
      ACHAT: 'shopping_cart',
      REQUISITION: 'request_quote',
      MISSION: 'flight_takeoff',
      FOURNITURE: 'inventory_2',
      SERVICE: 'engineering',
      MAINTENANCE: 'build',
      AUTRE: 'category',
    };
    return icons[type?.toUpperCase()] || 'receipt_long';
  }

  /**
   * Retourne la couleur selon le type
   */
  getTypeColor(type: string): string {
    const colors: { [key: string]: string } = {
      ACHAT: '#3b82f6',
      REQUISITION: '#f59e0b',
      MISSION: '#8b5cf6',
      FOURNITURE: '#10b981',
      SERVICE: '#ec4899',
      MAINTENANCE: '#6366f1',
      AUTRE: '#6b7280',
    };
    return colors[type?.toUpperCase()] || '#64748b';
  }

  // ============================================
  // ACTIONS
  // ============================================

  openPaiementDialog(): void {
    // Vérifier si l'utilisateur est autorisé (DAF uniquement)
    if (!this.canInitiatePayment()) {
      this.toastr.error(this.getUnauthorizedMessage());
      return;
    }

    if (this.selection.selected.length === 0) {
      this.toastr.warning('Veuillez sélectionner au moins une demande');
      return;
    }

    const dialogRef = this.dialog.open(PayementDialogComponent, {
      width: '700px',
      maxWidth: '95vw',
      data: {
        demandes: this.selection.selected,
        statsByType: this.selectedStatsByType,
      },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result?.success) {
        // Les demandes sélectionnées auront is_paid = 1 après initiation
        this.toastr.success('Paiement initié avec succès. Les demandes sont maintenant en attente de validation.');
        this.selection.clear();
        this.loadDemandes();
      }
    });
  }

  /**
   * Voir les détails - ouvre le bon composant selon le type
   */
  viewDetails(element: any): void {
    if (element.type_demande !== 'ACHAT') {
      // Réquisition, Mission, Fourniture, etc.
      this.dialog.open(ViewRequisitionComponent, {
        width: '900px',
        maxWidth: '95vw',
        data: element,
      });
    } else {
      // Achat
      this.dialog.open(ViewDetailDemandeComponent, {
        width: '900px',
        maxWidth: '95vw',
        data: element,
      });
    }
  }

  // ============================================
  // UTILITAIRES
  // ============================================

  formatMontant(montant: number): string {
    return new Intl.NumberFormat('fr-FR').format(montant || 0) + ' GNF';
  }

  formatDate(date: string): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  getStatusBadgeClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      draft: 'badge-draft',
      soumis: 'badge-submitted',
      approuve: 'badge-approved',
      en_attente_paiement: 'badge-pending',
    };
    return statusMap[status] || 'badge-default';
  }

  getStatusLabel(status: string): string {
    const labels: { [key: string]: string } = {
      draft: 'Brouillon',
      soumis: 'Soumis',
      approuve: 'Approuvé',
      en_attente_paiement: 'En attente',
    };
    return labels[status] || status;
  }

  /**
   * Retourne le label lisible du type
   */
  getTypeLabel(type: string): string {
    const labels: { [key: string]: string } = {
      ACHAT: 'Achat',
      REQUISITION: 'Réquisition',
      MISSION: 'Mission',
      FOURNITURE: 'Fourniture',
      SERVICE: 'Service',
      MAINTENANCE: 'Maintenance',
      AUTRE: 'Autre',
    };
    return labels[type?.toUpperCase()] || type || 'N/A';
  }
}
