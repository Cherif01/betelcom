import { Component, HostListener, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SelectionModel } from '@angular/cdk/collections';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { PayementDialogComponent } from '../../_modal/payement-dialog/payement-dialog.component';
import { ViewRequisitionComponent } from '../../_modal/view-requisition/view-requisition.component';
import { ViewDetailDemandeComponent } from '../../_modal/view-detail-demande/view-detail-demande.component';
import { TransactionSheetComponent } from '../../_modal/transaction-sheet/transaction-sheet.component';
import { FicheTransactionComponent } from '../../_modal/fiche-transaction/fiche-transaction.component';
import { RejectDialogComponent } from '../../_modal/reject-dialog/reject-dialog.component';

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

interface StatusFilter {
  key: number | 'all';
  label: string;
  icon: string;
  color: string;
  count: number;
}

type Periode = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';

@Component({
  selector: 'app-paiement-liste',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './paiement-liste.component.html',
  styleUrl: './paiement-liste.component.scss',
})
export class PaiementListeComponent implements OnInit {
  // ========== Onglets ==========
  selectedTabIndex = 0;
  isMobile = false;
  isTabletOrMobile = false;

  // ========== Tab 1 : Demandes à payer (existant, DAF) ==========
  demandes: DemandeUnpaid[] = [];
  filteredDemandes: DemandeUnpaid[] = [];
  isLoading = false;
  searchText = '';

  // Filtre période
  periode: Periode = 'today';
  dateDebut = '';
  dateFin = '';
  readonly periodes: { key: Periode; label: string; icon: string }[] = [
    { key: 'today', label: "Aujourd'hui", icon: 'today' },
    { key: 'yesterday', label: 'Hier', icon: 'event' },
    { key: 'week', label: 'Cette semaine', icon: 'date_range' },
    { key: 'month', label: 'Ce mois', icon: 'calendar_month' },
    { key: 'year', label: 'Cette année', icon: 'calendar_today' },
  ];

  // ========== Tab 2 : Paiements initiés (workflow multi-acteurs) ==========
  initiatedPayments: any[] = [];
  filteredInitiatedPayments: any[] = [];
  isLoadingInitiated = false;
  initSearchText = '';
  initPeriode: Periode = 'today';
  initDateDebut = '';
  initDateFin = '';
  selectedInitStatus: number | 'all' = 'all';

  initStatusFilters: StatusFilter[] = [
    { key: 'all', label: 'Tous', icon: 'list', color: '#6b7280', count: 0 },
    { key: 0, label: 'À traiter (Contrôle)', icon: 'pending_actions', color: '#f59e0b', count: 0 },
    { key: 1, label: 'Validé Contrôle (DT)', icon: 'engineering', color: '#3b82f6', count: 0 },
    { key: 2, label: 'Validé DT (DGA/DG)', icon: 'admin_panel_settings', color: '#8b5cf6', count: 0 },
    { key: 3, label: 'Renvoyé', icon: 'undo', color: '#ef4444', count: 0 },
  ];

  initDisplayedColumns: string[] = [
    'reference', 'description', 'demandeur', 'date', 'montant', 'status', 'actions',
  ];

  // Utilisateur connecté
  currentUser: any = null;
  userService: string = '';
  userServiceNames: string[] = [];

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
    this.checkScreenSize();
    this.setInitPeriode('today', false);
    // 1) Lecture rapide depuis localStorage (peut être partielle)
    this.loadCurrentUser();
    // 2) Rafraîchit depuis l'API pour garantir services[]
    this.refreshCurrentUserFromApi(() => {
      if (this.isDAF()) {
        this.loadDemandes();
      } else {
        this.selectedTabIndex = 0;
      }
      this.loadInitiatedPayments();
    });
    this.selection.changed.subscribe(() => {
      this.updateStats();
      this.updateSelectedStatsByType();
    });
  }

  /** Rafraîchit currentUser depuis /auth/users/auth pour avoir services[] à jour */
  private refreshCurrentUserFromApi(onReady?: () => void): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        if (res?.data) {
          this.currentUser = res.data;
          this.rebuildUserServiceNames();
          // Si des données étaient déjà chargées avant l'utilisateur, on ré-applique le filtre
          if (this.initiatedPayments.length) this.applyInitFilter();
        }
        if (onReady) onReady();
      },
      error: () => {
        if (onReady) onReady();
      },
    });
  }

  private rebuildUserServiceNames(): void {
    const services = this.currentUser?.services;
    if (Array.isArray(services) && services.length > 0) {
      this.userServiceNames = services
        .map((s: any) => (s?.libelle || s?.name || '').toString().toUpperCase().trim())
        .filter(Boolean);
    } else {
      const single = (
        this.currentUser?.service?.libelle ||
        this.currentUser?.service?.name ||
        this.currentUser?.service ||
        this.currentUser?.department?.name ||
        ''
      ).toString().toUpperCase().trim();
      this.userServiceNames = single ? [single] : [];
    }
    this.userService = this.userServiceNames[0] || '';
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  private checkScreenSize(): void {
    const w = window.innerWidth;
    this.isMobile = w < 768;
    this.isTabletOrMobile = w < 1024;
  }

  onTabChange(idx: number): void {
    this.selectedTabIndex = idx;
    if (idx === 1 && this.isDAF()) {
      // Tab "Paiements initiés" pour DAF
      if (!this.initiatedPayments.length) this.loadInitiatedPayments();
    }
  }

  setPeriode(key: Periode, reload = true): void {
    this.periode = key;
    const now = new Date();
    let debut: Date;
    let fin: Date = now;

    switch (key) {
      case 'today':
        debut = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'yesterday': {
        const y = new Date(now);
        y.setDate(now.getDate() - 1);
        debut = new Date(y.getFullYear(), y.getMonth(), y.getDate());
        fin = debut;
        break;
      }
      case 'week': {
        const day = now.getDay();
        const diff = day === 0 ? 6 : day - 1;
        debut = new Date(now);
        debut.setDate(now.getDate() - diff);
        debut = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate());
        break;
      }
      case 'month':
        debut = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        debut = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        if (reload) this.applyFilter();
        return;
    }

    this.dateDebut = this.toInputDate(debut);
    this.dateFin = this.toInputDate(fin);
    if (reload) this.applyFilter();
  }

  onDateInputChange(): void {
    this.periode = 'custom';
    this.applyFilter();
  }

  private toInputDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private parseISODate(v: string): Date | null {
    if (!v) return null;
    const [y, m, d] = v.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  // Charger l'utilisateur depuis localStorage (rapide, éventuellement partiel)
  loadCurrentUser(): void {
    const userData =
      localStorage.getItem('user') || localStorage.getItem('currentUser');
    if (userData) {
      try {
        this.currentUser = JSON.parse(userData);
        this.rebuildUserServiceNames();
      } catch (e) {
        console.error('Erreur parsing user:', e);
      }
    }
  }

  // ============================================
  // RÔLES / NIVEAUX D'ACCÈS
  // ============================================
  private matchAnyService(patterns: string[]): boolean {
    return this.userServiceNames.some(name =>
      patterns.some(p => name.includes(p) || p.includes(name))
    );
  }

  isDAF(): boolean {
    return this.matchAnyService([
      'DAF', 'DIRECTION ADMINISTRATIVE ET FINANCIERE', 'FINANCE',
    ]);
  }

  isControleGestion(): boolean {
    return this.matchAnyService([
      'GESTION DE CONTROLE', 'GESTION DE CONTRÔLE',
      'CONTROLE DE GESTION', 'CONTRÔLE DE GESTION',
      'G. CONTROLE', 'G.CONTROLE', 'G. CONTRÔLE',
    ]);
  }

  isDirecteurTechnique(): boolean {
    return this.matchAnyService([
      'DIRECTEUR TECHNIQUE', 'DIRECTION TECHNIQUE',
      'D. TECHNIQUE', 'D.TECHNIQUE',
    ]);
  }

  isDGADG(): boolean {
    return this.matchAnyService([
      'DGA', 'DIRECTEUR GENERAL ADJOINT', 'DIRECTION GENERALE ADJOINTE',
      'DG', 'DIRECTEUR GENERAL', 'DIRECTION GENERALE', 'DIRECTION GÉNÉRALE',
    ]);
  }

  /**
   * Peut voir un paiement initié : tout acteur autorisé (DAF, Contrôle, DT, DGA/DG)
   * voit l'ensemble de la liste. L'action (valider/renvoyer) reste, elle, restreinte
   * à celui qui a la main dans le flux (voir canValidateNow / canRenvoyer).
   */
  canViewInitiated(_status: any): boolean {
    return this.isDAF() || this.isControleGestion() || this.isDirecteurTechnique() || this.isDGADG();
  }

  /**
   * Peut modifier / agir sur un paiement initié : mêmes règles que la lecture
   * pour les non-DAF (car ils n'ont accès qu'à leur propre niveau).
   * Le DAF peut modifier / renvoyer tous les paiements.
   */
  canModifyInitiated(status: any): boolean {
    return this.canViewInitiated(status);
  }

  /**
   * Est-ce à mon tour de valider (mise en lumière) ?
   * Flux : 0 → Contrôle → 1 → DT → 2 → DGA/DG → 3 (final ou renvoyé)
   */
  isMyTurn(row: any): boolean {
    const s = Number(row?.status);
    if (this.isControleGestion() && s === 0) return true;
    if (this.isDirecteurTechnique() && s === 1) return true;
    if (this.isDGADG() && s === 2) return true;
    return false;
  }

  /** Label du prochain acteur (suivant le flux) */
  nextActorLabel(row: any): string {
    const s = Number(row?.status);
    switch (s) {
      case 0: return 'Contrôle de Gestion';
      case 1: return 'Directeur Technique';
      case 2: return 'DGA / DG';
      case 3: return 'À retraiter';
      default: return '';
    }
  }

  canValidateNow(row: any): boolean {
    return this.isMyTurn(row);
  }

  canRenvoyer(row: any): boolean {
    // DAF peut toujours renvoyer, sinon uniquement si c'est mon tour
    return this.isDAF() || this.isMyTurn(row);
  }

  // Vérifier si l'utilisateur peut initier le paiement (DAF uniquement)
  canInitiatePayment(): boolean {
    return this.isDAF();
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
          this.applyFilter();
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
    let list = [...this.demandes];

    // Recherche uniquement — pas de filtre période sur le tab "Initier"
    // (le back renvoie déjà toutes les demandes non initiées en paiement)
    const search = this.searchText.toLowerCase().trim();
    if (search) {
      list = list.filter(
        (d) =>
          d.reference?.toLowerCase().includes(search) ||
          d.description?.toLowerCase().includes(search) ||
          d.type_demande?.toLowerCase().includes(search) ||
          d.createdBy?.name?.toLowerCase().includes(search)
      );
    }

    this.filteredDemandes = list;

    // Réinitialiser la sélection si des éléments disparaissent
    const newSelection = this.selection.selected.filter((s) =>
      this.filteredDemandes.includes(s)
    );
    this.selection.clear();
    newSelection.forEach((s) => this.selection.select(s));

    // Mettre à jour les stats et répartitions selon la période/recherche
    this.updateStats();
    this.updateStatsByType();
  }

  clearSearch(): void {
    this.searchText = '';
    this.applyFilter();
  }

  // ============================================
  // STATISTIQUES
  // ============================================

  updateStats(): void {
    this.stats.total = this.filteredDemandes.length;
    this.stats.selected = this.selection.selected.length;
    this.stats.montantTotal = this.filteredDemandes.reduce(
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

    this.filteredDemandes.forEach((d) => {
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

  // ============================================
  // PAIEMENTS INITIÉS (workflow multi-acteurs)
  // ============================================

  /**
   * Charge la liste des paiements initiés depuis portail/demande-payments.
   * Sans paramètre le backend retourne les données d'aujourd'hui.
   */
  loadInitiatedPayments(): void {
    this.isLoadingInitiated = true;
    const params: any = {};
    if (this.initDateDebut) params.date_debut = this.initDateDebut;
    if (this.initDateFin) params.date_fin = this.initDateFin;

    this.service
      .getall('portail', 'demande-payments', false, params, false)
      .subscribe({
        next: (res: any) => {
          const data = res?.data || (Array.isArray(res) ? res : []);
          this.initiatedPayments = Array.isArray(data) ? data : [];
          this.applyInitFilter();
          this.isLoadingInitiated = false;
        },
        error: (err) => {
          console.error('Erreur chargement paiements initiés:', err);
          this.initiatedPayments = [];
          this.filteredInitiatedPayments = [];
          this.isLoadingInitiated = false;
          this.toastr.error(err?.error?.message || 'Impossible de charger les paiements initiés');
        },
      });
  }

  setInitPeriode(key: Periode, reload = true): void {
    this.initPeriode = key;
    const now = new Date();
    let debut: Date;
    let fin: Date = now;

    switch (key) {
      case 'today':
        debut = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'yesterday': {
        const y = new Date(now);
        y.setDate(now.getDate() - 1);
        debut = new Date(y.getFullYear(), y.getMonth(), y.getDate());
        fin = debut;
        break;
      }
      case 'week': {
        const day = now.getDay();
        const diff = day === 0 ? 6 : day - 1;
        debut = new Date(now);
        debut.setDate(now.getDate() - diff);
        debut = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate());
        break;
      }
      case 'month':
        debut = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        debut = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        if (reload) this.loadInitiatedPayments();
        return;
    }

    this.initDateDebut = this.toInputDate(debut);
    this.initDateFin = this.toInputDate(fin);
    if (reload) this.loadInitiatedPayments();
  }

  onInitDateInputChange(): void {
    this.initPeriode = 'custom';
    this.loadInitiatedPayments();
  }

  /** Applique filtre accès + statut + recherche */
  applyInitFilter(): void {
    // 1) Accès par rôle : ne montre que ce que l'utilisateur peut voir
    let list = this.initiatedPayments.filter(p => this.canViewInitiated(p?.status));

    // 2) Compteurs par statut (basés sur ce que l'utilisateur voit)
    this.updateInitStatusCounts(list);

    // 3) Filtre par statut sélectionné
    if (this.selectedInitStatus !== 'all') {
      list = list.filter(p => Number(p?.status) === Number(this.selectedInitStatus));
    }

    // 4) Recherche texte
    const q = this.initSearchText.toLowerCase().trim();
    if (q) {
      list = list.filter(p =>
        p?.reference?.toLowerCase().includes(q) ||
        p?.description?.toLowerCase().includes(q) ||
        p?.createdBy?.name?.toLowerCase().includes(q)
      );
    }

    this.filteredInitiatedPayments = list;
  }

  updateInitStatusCounts(data: any[]): void {
    this.initStatusFilters.forEach(f => f.count = 0);
    // Total
    this.initStatusFilters[0].count = data.length;
    data.forEach(d => {
      const s = Number(d?.status);
      const filter = this.initStatusFilters.find(f => f.key === s);
      if (filter) filter.count++;
    });
  }

  setInitStatusFilter(key: number | 'all'): void {
    this.selectedInitStatus = key;
    this.applyInitFilter();
  }

  onInitStatusFilterChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.setInitStatusFilter(val === 'all' ? 'all' : Number(val));
  }

  clearInitSearch(): void {
    this.initSearchText = '';
    this.applyInitFilter();
  }

  /**
   * Valide le paiement au niveau courant → passe au niveau suivant
   * Flux : 0 → 1 (Contrôle valide) / 1 → 2 (DT valide) / 2 → 3 (DGA/DG valide)
   */
  validatePayment(row: any): void {
    if (!this.canValidateNow(row)) {
      this.toastr.warning("Vous ne pouvez pas valider ce paiement à cette étape", "Action refusée");
      return;
    }
    this.service
      .getInURL('portail', 'demande-payments/approve', row.id, true)
      .subscribe({
        next: (res: any) => {
          if (res?.status === 1) {
            this.toastr.success(res?.message || 'Paiement validé et transmis au niveau suivant', 'Validation réussie');
            this.loadInitiatedPayments();
          } else {
            this.toastr.error(res?.message || 'Validation refusée', 'Erreur');
          }
        },
        error: (err) => {
          this.toastr.error(err?.error?.message || 'Erreur lors de la validation', 'Erreur');
        },
      });
  }

  /**
   * Renvoie un paiement au demandeur (avec motif) → status 3
   */
  rejectPayment(row: any): void {
    if (!this.canRenvoyer(row)) {
      this.toastr.warning("Vous ne pouvez pas renvoyer ce paiement", "Action refusée");
      return;
    }
    this.dialog
      .open(RejectDialogComponent, {
        width: '600px',
        maxWidth: '95vw',
        disableClose: true,
        data: { demande: row, title: 'Renvoyer le paiement' },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result?.motif) {
          this.service
            .create('portail', `demande-payments/reject/${row.id}`, { motif: result.motif }, true)
            .subscribe({
              next: (res: any) => {
                if (res?.status === 1) {
                  this.toastr.success(res?.message || 'Paiement renvoyé', 'Renvoi confirmé');
                  this.loadInitiatedPayments();
                } else {
                  this.toastr.error(res?.message || 'Erreur lors du renvoi', 'Erreur');
                }
              },
              error: (err) => {
                this.toastr.error(err?.error?.message || 'Erreur lors du renvoi', 'Erreur');
              },
            });
        }
      });
  }

  /**
   * Ouvre la fiche de la transaction (paiement initié)
   */
  viewPaymentDetails(row: any): void {
    this.dialog.open(TransactionSheetComponent, {
      width: '1000px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: this.buildPaymentPayload(row),
      panelClass: 'transaction-sheet-dialog',
    });
  }

  openPaymentFiche(row: any): void {
    this.dialog.open(FicheTransactionComponent, {
      width: '850px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: this.buildPaymentPayload(row),
      panelClass: 'fiche-transaction-dialog',
    });
  }

  private buildPaymentPayload(row: any): any {
    if (Array.isArray(row?.demandes) && row.demandes.length) return row;
    const p = row?.payment || {};
    return {
      ...p,
      reference: p.reference || row?.reference,
      montant: p.montant ?? row?.montant,
      created_at: p.created_at || row?.created_at,
      updated_at: p.updated_at || row?.updated_at,
      createdBy: p.createdBy || row?.createdBy,
      description: p.description || row?.description,
      evolutions: p.evolutions || row?.evolutions,
      cheque: p.cheque || p.cheque_path || row?.cheque,
      demandes: [row],
    };
  }

  // ============================================
  // Libellés / classes de statut (workflow paiement)
  // ============================================
  getInitStatusLabel(status: any): string {
    switch (Number(status)) {
      case 0: return 'À traiter (Contrôle)';
      case 1: return 'Validé Contrôle (DT)';
      case 2: return 'Validé DT (DGA/DG)';
      case 3: return 'Renvoyé';
      default: return 'Inconnu';
    }
  }

  getInitStatusIcon(status: any): string {
    switch (Number(status)) {
      case 0: return 'pending_actions';
      case 1: return 'engineering';
      case 2: return 'admin_panel_settings';
      case 3: return 'undo';
      default: return 'help';
    }
  }

  getInitStatusClass(status: any): string {
    switch (Number(status)) {
      case 0: return 'status-warning';
      case 1: return 'status-info';
      case 2: return 'status-primary';
      case 3: return 'status-danger';
      default: return 'status-default';
    }
  }

  getPaymentMontant(row: any): number {
    return Number(row?.montant) || Number(row?.payment?.montant) || 0;
  }

  formatPaymentDate(row: any): string {
    const d = row?.created_at || row?.date_paiement || row?.updated_at;
    if (!d) return 'N/A';
    return this.formatDate(d);
  }
}
