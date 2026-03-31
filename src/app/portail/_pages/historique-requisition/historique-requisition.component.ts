import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ViewRequisitionComponent } from '../../_modal/view-requisition/view-requisition.component';
import { ViewDetailDemandeComponent } from '../../_modal/view-detail-demande/view-detail-demande.component';
import { TransactionSheetComponent } from '../../_modal/transaction-sheet/transaction-sheet.component';
import { FicheTransactionComponent } from '../../_modal/fiche-transaction/fiche-transaction.component';
import { ConfirmActionDialogComponent, ConfirmActionData } from '../../_modal/confirm-action-dialog/confirm-action-dialog.component';

interface DemandeReglee {
  id: number;
  reference: string;
  description: string;
  type_demande?: string;
  createdBy?: any;
  created_at: string;
  total_brut?: number;
  montant_total?: number;
  status: string;
  payment?: any;
  files?: any[];
}

interface TypeStats {
  type: string;
  count: number;
  montant: number;
  montantPaye: number;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-historique-requisition',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './historique-requisition.component.html',
  styleUrl: './historique-requisition.component.scss',
})
export class HistoriqueRequisitionComponent implements OnInit, AfterViewInit {
  demandes: DemandeReglee[] = [];
  filteredDemandes: DemandeReglee[] = [];
  isLoading = true;
  isFirstLoad = true;
  searchText = '';

  selectedStatus = 'all';
  selectedType = 'all';
  selectedPeriod = 'all';
  dateDebut = '';
  dateFin = '';

  viewingFile: any = null;
  viewingFileUrl: SafeResourceUrl | null = null;
  viewingDemande: DemandeReglee | any;
  iframeError = false;

  // Onglet actif
  selectedTabIndex = 0;

  // DataSources pour les tableaux avec pagination
  historiqueDataSource = new MatTableDataSource<DemandeReglee>([]);
  paiementsDataSource = new MatTableDataSource<DemandeReglee>([]);

  // Paginators
  @ViewChild('historiquePaginator') historiquePaginator!: MatPaginator;
  @ViewChild('paiementsPaginator') paiementsPaginator!: MatPaginator;

  displayedColumns: string[] = [
    'reference',
    'description',
    'montant',
    'status',
    'created_init',
    'updated_by',
    'actions',
  ];

  stats = { total: 0, montantTotal: 0, montantPaye: 0, nombreFichiers: 0 };
  statsByType: TypeStats[] = [];
  uniqueTypes: string[] = [];
  message = '';

  // Utilisateur connecté
  currentUser: any = null;
  userService: string = '';

  // Mapping des services autorisés par statut pour le paiement
  // Workflow: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  private readonly statusServiceMap: Record<number, string[]> = {
    0: ['GESTION DE CONTROLE', 'CONTROLE', 'GESTION CONTROLE', 'GES. C', 'G.CONTROLE', 'G. CONTROLE'],
    1: ['DIRECTEUR TECHNIQUE', 'DIRECTION TECHNIQUE', 'D. TECHNIQUE', 'D.TECHNIQUE'],
    2: ['DGA', 'DG', 'DIRECTION GENERALE'],
  };

  // Statut autorisé pour l'utilisateur connecté (null = tous les statuts confirmés)
  userAllowedStatus: number | null = null;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private sanitizer: DomSanitizer,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.loadCurrentUserFromAPI();
  }

  ngAfterViewInit(): void {
    // Connecter les paginators apres l'initialisation de la vue
    setTimeout(() => {
      this.connectPaginators();
    });
  }

  // Connecter les paginators aux datasources
  private connectPaginators(): void {
    if (this.historiquePaginator) {
      this.historiqueDataSource.paginator = this.historiquePaginator;
    }
    if (this.paiementsPaginator) {
      this.paiementsDataSource.paginator = this.paiementsPaginator;
    }
  }

  // Charger l'utilisateur connecté depuis l'API (comme le sidebar)
  loadCurrentUserFromAPI(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.currentUser = res.data;
        const services = this.currentUser?.services;
        let serviceName = '';

        if (Array.isArray(services) && services.length > 0) {
          serviceName = services[0]?.libelle || services[0]?.name || '';
        } else if (this.currentUser?.service) {
          serviceName =
            this.currentUser.service?.libelle ||
            this.currentUser.service?.name ||
            (typeof this.currentUser.service === 'string'
              ? this.currentUser.service
              : '');
        }

        this.userService = serviceName.toString().toUpperCase().trim();

        // Historique accessible à tous - le backend filtre déjà par session active
        this.userAllowedStatus = null;

        // Charger les demandes après avoir l'utilisateur
        this.loadDemandes();
      },
      error: () => {
        // Fallback: charger depuis localStorage
        this.loadCurrentUserFromStorage();
        this.loadDemandes();
      }
    });
  }

  // Fallback: Charger depuis localStorage
  loadCurrentUserFromStorage(): void {
    const userData = localStorage.getItem('user') || localStorage.getItem('currentUser');
    if (userData) {
      try {
        this.currentUser = JSON.parse(userData);
        const services = this.currentUser?.services;
        let serviceName = '';

        if (Array.isArray(services) && services.length > 0) {
          serviceName = services[0]?.libelle || services[0]?.name || '';
        } else if (this.currentUser?.service) {
          serviceName =
            this.currentUser.service?.libelle ||
            this.currentUser.service?.name ||
            (typeof this.currentUser.service === 'string'
              ? this.currentUser.service
              : '');
        }

        this.userService = serviceName.toString().toUpperCase().trim();
        // Historique accessible à tous - le backend filtre déjà par session
        this.userAllowedStatus = null;
      } catch (e) {
        // Erreur parsing user - ignorer silencieusement
      }
    }
  }

  // Déterminer quel statut l'utilisateur peut voir selon son service
  // Workflow: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  getAllowedStatusForUser(): number | null {
    const normalizedUserService = this.normalizeServiceName(this.userService);

    // DG et DGA peuvent approuver les demandes status=2
    if (normalizedUserService === 'DG' || normalizedUserService === 'DGA' || normalizedUserService === 'DIRECTION GENERALE') {
      return 2; // Approbation finale
    }

    // D. Technique peut valider les demandes status=1
    if (normalizedUserService.includes('TECHNIQUE') || normalizedUserService.includes('D. TECHNIQUE') || normalizedUserService === 'DIRECTEUR TECHNIQUE') {
      return 1; // Validation D. Technique
    }

    // Vérifier chaque niveau de statut pour les autres services
    for (const [status, services] of Object.entries(this.statusServiceMap)) {
      const statusNum = Number(status);
      // Utiliser une comparaison normalisée
      if (
        services.some((service) => {
          const normalizedAllowed = this.normalizeServiceName(service);
          return (
            normalizedUserService === normalizedAllowed ||
            normalizedUserService.includes(normalizedAllowed) ||
            (normalizedAllowed.length > 3 && normalizedAllowed.includes(normalizedUserService))
          );
        })
      ) {
        return statusNum;
      }
    }
    // Si aucun service correspondant, l'utilisateur ne voit que l'historique (status >= 3)
    return null;
  }

  // Filtrer les demandes selon le service de l'utilisateur
  filterByUserService(data: any[]): any[] {
    if (this.userAllowedStatus !== null) {
      // L'utilisateur a un statut spécifique à traiter (0, 1 ou 2)
      // Il voit UNIQUEMENT les demandes avec ce statut
      return data.filter(
        (d) => this.getStatusValue(d) === this.userAllowedStatus
      );
    } else {
      // L'utilisateur n'a pas de service correspondant (ou admin)
      // Il voit uniquement l'historique confirmé (status >= 3)
      return data.filter((d) => this.getStatusValue(d) >= 3);
    }
  }

  // Message personnalisé selon le service
  // Workflow paiement: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  getEmptyMessage(): string {
    if (this.userAllowedStatus === 0) {
      return 'Aucune demande en attente de validation du Gestion de Contrôle';
    } else if (this.userAllowedStatus === 1) {
      return 'Aucune demande en attente de validation de la Direction Technique';
    } else if (this.userAllowedStatus === 2) {
      return "Aucune demande en attente d'approbation finale du DG/DGA";
    } else {
      return "Aucune demande confirmée dans l'historique";
    }
  }

  // Titre de la page selon le service
  // Workflow: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  getPageTitle(): string {
    if (this.userAllowedStatus === 0) {
      return 'Validation Gestion de Contrôle';
    } else if (this.userAllowedStatus === 1) {
      return 'Validation Direction Technique';
    } else if (this.userAllowedStatus === 2) {
      return 'Approbation DG/DGA';
    } else {
      return 'Historique des Paiements';
    }
  }

  // Sous-titre de la page selon le service
  getPageSubtitle(): string {
    if (this.userAllowedStatus === 0) {
      return 'Demandes en attente de validation du contrôle';
    } else if (this.userAllowedStatus === 1) {
      return 'Demandes en attente de validation technique';
    } else if (this.userAllowedStatus === 2) {
      return "Demandes en attente d'approbation finale de la Direction";
    } else {
      return 'Suivi des demandes réglées et payées';
    }
  }

  // Icône de la page selon le service
  getPageIcon(): string {
    if (this.userAllowedStatus === 0) {
      return 'fact_check';
    } else if (this.userAllowedStatus === 1) {
      return 'engineering';
    } else if (this.userAllowedStatus === 2) {
      return 'verified_user';
    } else {
      return 'history';
    }
  }

  // Vérifier si c'est la vue historique (status >= 3)
  isHistoryView(): boolean {
    return this.userAllowedStatus === null;
  }

  loadDemandes(): void {
    if (!this.isFirstLoad) {
      this.toastr.info('Actualisation...');
    }

    this.service.getall('portail', 'demande-payments').subscribe({
      next: (res: any) => {
        this.isLoading = false;
        this.isFirstLoad = false;
        this.message = '';

        // Accepter les données même si status n'est pas 1 (certaines APIs retournent success/data)
        const data = res?.data || res?.demandes || res;
        if (Array.isArray(data) && data.length > 0) {
          // Stocker toutes les demandes
          this.demandes = data;

          // Extraire les types uniques
          this.extractUniqueTypes();

          // Appliquer les filtres et calculer les stats
          this.applyFilters();

          if (this.filteredDemandes.length === 0) {
            this.message = this.getEmptyMessage();
          }
        } else if (res?.status === 1 && Array.isArray(res.data)) {
          // Format standard avec status = 1
          this.demandes = res.data;
          this.extractUniqueTypes();
          this.applyFilters();

          if (this.filteredDemandes.length === 0) {
            this.message = this.getEmptyMessage();
          }
        } else {
          this.demandes = [];
          this.filteredDemandes = [];
          this.updateDataSources();
          this.updateStats();
          this.message = res?.message || 'Aucune donnée disponible';
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.isFirstLoad = false;
        this.demandes = [];
        this.filteredDemandes = [];
        this.updateDataSources();
        this.message =
          err?.error?.message || 'Erreur de chargement des données';
      },
    });
  }

  extractUniqueTypes(): void {
    const types = new Set<string>();
    this.demandes.forEach((d) => {
      if (d.type_demande) types.add(d.type_demande);
    });
    this.uniqueTypes = Array.from(types);
  }

  applyFilters(): void {
    let filtered = [...this.demandes];

    if (this.searchText) {
      const search = this.searchText.toLowerCase().trim();
      filtered = filtered.filter(
        (d) =>
          d.reference?.toLowerCase().includes(search) ||
          d.description?.toLowerCase().includes(search) ||
          d.type_demande?.toLowerCase().includes(search) ||
          d.createdBy?.name?.toLowerCase().includes(search) ||
          d.payment?.reference?.toLowerCase().includes(search)
      );
    }

    if (this.selectedType !== 'all') {
      filtered = filtered.filter((d) => d.type_demande === this.selectedType);
    }

    if (this.selectedStatus !== 'all') {
      filtered = filtered.filter((d) => d.status === this.selectedStatus);
    }

    if (this.selectedPeriod !== 'all') {
      const now = new Date();
      const startDate = new Date();
      switch (this.selectedPeriod) {
        case 'today':
          startDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          startDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(now.getMonth() - 1);
          break;
        case 'year':
          startDate.setFullYear(now.getFullYear() - 1);
          break;
      }
      filtered = filtered.filter((d) => new Date(d.created_at) >= startDate);
    }

    if (this.dateDebut) {
      filtered = filtered.filter(
        (d) => new Date(d.created_at) >= new Date(this.dateDebut)
      );
    }

    if (this.dateFin) {
      const fin = new Date(this.dateFin);
      fin.setHours(23, 59, 59, 999);
      filtered = filtered.filter((d) => new Date(d.created_at) <= fin);
    }

    this.filteredDemandes = filtered;
    this.updateDataSources();
    this.updateStats();
    this.updateStatsByType();
  }

  clearFilters(): void {
    this.searchText = '';
    this.selectedStatus = 'all';
    this.selectedType = 'all';
    this.selectedPeriod = 'all';
    this.dateDebut = '';
    this.dateFin = '';
    this.filteredDemandes = [...this.demandes];
    this.updateDataSources();
    this.updateStats();
    this.updateStatsByType();
  }

  // Mettre a jour les datasources pour les deux onglets
  private updateDataSources(): void {
    // Historique = status >= 3 (paye)
    const historique = this.filteredDemandes.filter((d: any) => this.getStatusValue(d) >= 3);
    // Paiements en cours = status < 3
    const paiements = this.filteredDemandes.filter((d: any) => this.getStatusValue(d) < 3);

    this.historiqueDataSource.data = historique;
    this.paiementsDataSource.data = paiements;

    // Reconnecter les paginators si necessaire
    setTimeout(() => this.connectPaginators());
  }

  updateStats(): void {
    this.stats.total = this.filteredDemandes.length;
    this.stats.montantTotal = this.filteredDemandes.reduce(
      (sum, d) => sum + this.getMontant(d),
      0
    );
    this.stats.montantPaye = this.filteredDemandes.reduce(
      (sum, d) => sum + this.getMontantPaye(d),
      0
    );
    this.stats.nombreFichiers = this.filteredDemandes.reduce(
      (sum, d) => sum + (d.files?.length || 0),
      0
    );
  }

  updateStatsByType(): void {
    const typeMap = new Map<
      string,
      { count: number; montant: number; montantPaye: number }
    >();
    this.filteredDemandes.forEach((d) => {
      const type = d.type_demande || 'AUTRE';
      const montant = this.getMontant(d);
      const montantPaye = this.getMontantPaye(d);
      if (typeMap.has(type)) {
        const existing = typeMap.get(type)!;
        existing.count++;
        existing.montant += montant;
        existing.montantPaye += montantPaye;
      } else {
        typeMap.set(type, { count: 1, montant, montantPaye });
      }
    });
    this.statsByType = Array.from(typeMap.entries()).map(([type, data]) => ({
      type,
      ...data,
      icon: this.getTypeIcon(type),
      color: this.getTypeColor(type),
    }));
  }

  getMontant(demande: any): number {
    return demande.total_brut || demande.montant_total || 0;
  }

  getMontantPaye(demande: any): number {
    return (
      demande.payment?.montant ||
      demande.montant_paye ||
      this.getMontant(demande)
    );
  }

  getTypeIcon(type: any): string {
    const icons: Record<string, string> = {
      ACHAT: 'shopping_cart',
      REQUISITION: 'request_quote',
      MISSION: 'flight_takeoff',
      FOURNITURE: 'inventory_2',
      SERVICE: 'engineering',
      MAINTENANCE: 'build',
      AUTRE: 'category',
    };
    const key =
      typeof type === 'string'
        ? type.toUpperCase()
        : (type?.libelle || type?.name || '').toString().toUpperCase();
    return icons[key] || 'receipt_long';
  }

  getTypeColor(type: any): string {
    const colors: Record<string, string> = {
      ACHAT: '#3b82f6',
      REQUISITION: '#f59e0b',
      MISSION: '#8b5cf6',
      FOURNITURE: '#10b981',
      SERVICE: '#ec4899',
      MAINTENANCE: '#6366f1',
      AUTRE: '#6b7280',
    };
    const key =
      typeof type === 'string'
        ? type.toUpperCase()
        : (type?.libelle || type?.name || '').toString().toUpperCase();
    return colors[key] || '#64748b';
  }

  getTypeLabel(type: string): string {
    const labels: Record<string, string> = {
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

  getStatusConfig(status: any): {
    label: string;
    color: string;
    icon: string;
    bg: string;
  } {
    const configs: Record<string, any> = {
      paye: {
        label: 'Payé',
        color: '#10b981',
        icon: 'check_circle',
        bg: '#d1fae5',
      },
      regle: {
        label: 'Réglé',
        color: '#10b981',
        icon: 'verified',
        bg: '#d1fae5',
      },
      paid: {
        label: 'Payé',
        color: '#10b981',
        icon: 'check_circle',
        bg: '#d1fae5',
      },
      en_cours: {
        label: 'En cours',
        color: '#f59e0b',
        icon: 'pending',
        bg: '#fef3c7',
      },
      pending: {
        label: 'En attente',
        color: '#f59e0b',
        icon: 'schedule',
        bg: '#fef3c7',
      },
      approuve: {
        label: 'Approuvé',
        color: '#3b82f6',
        icon: 'thumb_up',
        bg: '#dbeafe',
      },
      rejete: {
        label: 'Rejeté',
        color: '#ef4444',
        icon: 'cancel',
        bg: '#fee2e2',
      },
      annule: {
        label: 'Annulé',
        color: '#6b7280',
        icon: 'block',
        bg: '#f3f4f6',
      },
    };

    // Gérer le cas où status est un objet (ex: {libelle: 'Payé'})
    let statusKey = '';
    if (typeof status === 'string') {
      statusKey = status.toLowerCase();
    } else if (status?.libelle) {
      statusKey = String(status.libelle).toLowerCase();
    } else if (status?.name) {
      statusKey = String(status.name).toLowerCase();
    } else if (status?.code) {
      statusKey = String(status.code).toLowerCase();
    }

    const label =
      typeof status === 'string'
        ? status
        : status?.libelle || status?.name || 'N/A';
    return (
      configs[statusKey] || {
        label,
        color: '#6b7280',
        icon: 'help',
        bg: '#f3f4f6',
      }
    );
  }

  // ===== FILE VIEWER =====
  viewFiles(demande: DemandeReglee): void {
    if (!demande.files?.length) {
      this.toastr.info('Aucun fichier attaché');
      return;
    }
    this.viewingDemande = demande;
    this.viewFile(demande.files[0]);
  }

  viewFile(file: any): void {
    this.viewingFile = file;
    this.iframeError = false;
    this.viewingFileUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
      file.path || file.url || ''
    );
  }

  closeViewer(): void {
    this.viewingFile = null;
    this.viewingFileUrl = null;
    this.viewingDemande = null;
    this.iframeError = false;
  }

  nextFile(): void {
    if (!this.viewingDemande?.files) return;
    const idx = this.viewingDemande.files.findIndex(
      (f: any) => f === this.viewingFile
    );
    if (idx < this.viewingDemande.files.length - 1)
      this.viewFile(this.viewingDemande.files[idx + 1]);
  }

  prevFile(): void {
    if (!this.viewingDemande?.files) return;
    const idx = this.viewingDemande.files.findIndex(
      (f: any) => f === this.viewingFile
    );
    if (idx > 0) this.viewFile(this.viewingDemande.files[idx - 1]);
  }

  getCurrentFileIndex(): number {
    if (!this.viewingDemande?.files || !this.viewingFile) return 0;
    return (
      this.viewingDemande.files.findIndex((f: any) => f === this.viewingFile) +
      1
    );
  }

  getTotalFiles(): number {
    return this.viewingDemande?.files?.length || 0;
  }

  handleIframeError(): void {
    this.iframeError = true;
  }
  handleImageError(event: any): void {
    event.target.style.display = 'none';
  }

  // ===== ACTIONS =====

  // Normaliser le nom du service (enlever accents, espaces multiples)
  private normalizeServiceName(name: string): string {
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Enlever accents
      .toUpperCase()
      .trim()
      .replace(/\s+/g, ' '); // Espaces multiples -> simple
  }

  // Vérifier si l'utilisateur peut accepter la demande
  canAcceptDemande(demande: any): boolean {
    const status = this.getStatusValue(demande);

    // Si status >= 3, c'est déjà payé
    if (status >= 3) return false;

    // Si le service utilisateur est vide, il ne peut rien valider
    if (!this.userService || this.userService.trim() === '') {
      return false;
    }

    // Récupérer les services autorisés pour ce statut
    const allowedServices = this.statusServiceMap[status];
    if (!allowedServices) {
      return false;
    }

    // Vérifier si le service de l'utilisateur est dans la liste
    const normalizedUserService = this.normalizeServiceName(this.userService);
    return allowedServices.some((service) => {
      const normalizedAllowed = this.normalizeServiceName(service);
      return (
        normalizedUserService === normalizedAllowed ||
        normalizedUserService.includes(normalizedAllowed) ||
        (normalizedAllowed.length > 3 && normalizedAllowed.includes(normalizedUserService))
      );
    });
  }

  // Obtenir la valeur numérique du statut
  getStatusValue(demande: any): number {
    const status = demande?.status;
    if (typeof status === 'number') return status;
    if (typeof status === 'string') {
      // Vérifier si c'est un nombre sous forme de string
      const num = parseInt(status, 10);
      if (!isNaN(num)) return num;
      // Vérifier les valeurs textuelles connues
      const statusLower = status.toLowerCase();
      if (statusLower === 'paye' || statusLower === 'payé' || statusLower === 'paid' || statusLower === 'regle' || statusLower === 'réglé') {
        return 3;
      }
      if (statusLower === 'approuve' || statusLower === 'approuvé' || statusLower === 'approved') {
        return 2;
      }
      if (statusLower === 'valide' || statusLower === 'validé' || statusLower === 'validated') {
        return 1;
      }
    }
    if (status?.code !== undefined) return Number(status.code) || 0;
    if (status?.value !== undefined) return Number(status.value) || 0;
    if (status?.id !== undefined) return Number(status.id) || 0;
    // Si le statut est un objet avec libelle
    if (status?.libelle) {
      const libelle = String(status.libelle).toLowerCase();
      if (libelle.includes('pay') || libelle.includes('regl')) return 3;
      if (libelle.includes('approuv')) return 2;
      if (libelle.includes('valid')) return 1;
    }
    return 0;
  }

  // Obtenir le label du prochain statut
  // Workflow: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  getNextStatusLabel(demande: any): string {
    const status = this.getStatusValue(demande);
    const labels: Record<number, string> = {
      0: 'Valider (G. Contrôle)',
      1: 'Valider (D. Technique)',
      2: 'Approuver (DG/DGA)',
    };
    return labels[status] || 'Valider';
  }

  // Obtenir le label du statut actuel
  // Workflow: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  getStatusLabel(demande: any): string {
    const status = this.getStatusValue(demande);
    const labels: Record<
      number,
      { label: string; color: string; icon: string; bg: string }
    > = {
      0: {
        label: 'En attente G. Contrôle',
        color: '#f59e0b',
        icon: 'hourglass_empty',
        bg: '#fef3c7',
      },
      1: {
        label: 'En attente D. Technique',
        color: '#3b82f6',
        icon: 'engineering',
        bg: '#dbeafe',
      },
      2: {
        label: 'En attente DG/DGA',
        color: '#8b5cf6',
        icon: 'verified_user',
        bg: '#ede9fe',
      },
      3: {
        label: 'Payé',
        color: '#10b981',
        icon: 'check_circle',
        bg: '#d1fae5',
      },
    };
    return labels[status]?.label || 'Inconnu';
  }

  // Configuration du statut pour l'affichage
  // Workflow: G.Contrôle (status=0) -> D. Technique (status=1) -> DG/DGA (status=2) -> Payé (status=3)
  getStatusDisplayConfig(demande: any): {
    label: string;
    color: string;
    icon: string;
    bg: string;
  } {
    const status = this.getStatusValue(demande);
    const configs: Record<
      number,
      { label: string; color: string; icon: string; bg: string }
    > = {
      0: {
        label: 'En attente G. Contrôle',
        color: '#f59e0b',
        icon: 'hourglass_empty',
        bg: '#fef3c7',
      },
      1: {
        label: 'En attente D. Technique',
        color: '#3b82f6',
        icon: 'engineering',
        bg: '#dbeafe',
      },
      2: {
        label: 'En attente DG/DGA',
        color: '#8b5cf6',
        icon: 'verified_user',
        bg: '#ede9fe',
      },
      3: {
        label: 'Payé',
        color: '#10b981',
        icon: 'check_circle',
        bg: '#d1fae5',
      },
    };
    return (
      configs[status] || {
        label: 'Inconnu',
        color: '#6b7280',
        icon: 'help',
        bg: '#f3f4f6',
      }
    );
  }

  // Accepter une demande (changer le statut)
  accepterDemande(demande: any): void {
    if (!demande?.id) {
      this.toastr.error('ID de demande invalide');
      return;
    }

    const currentStatus = this.getStatusValue(demande);
    const nextStatus = currentStatus + 1;
    const actionLabel = this.getNextStatusLabel(demande);

    // Ouvrir le dialog de confirmation
    const dialogData: ConfirmActionData = {
      title: 'Confirmation de validation',
      message: `Voulez-vous ${actionLabel.toLowerCase()} la demande <strong>${demande.reference}</strong> ?`,
      confirmText: 'Confirmer',
      cancelText: 'Annuler',
      icon: nextStatus >= 3 ? 'check_circle' : 'verified',
      color: 'success',
      isHtml: true
    };

    const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
      width: '420px',
      disableClose: true,
      data: dialogData
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      // Appel API GET pour changer le statut
      this.service
        .getall('portail', `demande-payments/status/${demande.id}`)
        .subscribe({
          next: (res: any) => {
            if (res?.status === 1) {
              this.toastr.success(
                `Demande ${nextStatus >= 3 ? 'payée' : 'validée'} avec succès`
              );

              // Mettre à jour localement le statut de la demande
              demande.status = nextStatus;

              // Rafraîchir les stats
              this.updateStats();
              this.updateStatsByType();
              this.loadDemandes();
            } else {
              this.toastr.error(res?.message || 'Erreur lors de la validation');
            }
          },
          error: (err) => {
            this.toastr.error(
              err?.error?.message || 'Erreur lors de la validation'
            );
          },
        });
    });
  }

  viewDetails(element: any): void {
    const component_: any =
      element.type_demande !== 'ACHAT'
        ? ViewRequisitionComponent
        : ViewDetailDemandeComponent;
    this.dialog.open(component_, {
      width: '900px',
      maxWidth: '95vw',
      data: element,
    });
  }

  downloadPaymentReceipt(demande: DemandeReglee): void {
    if (demande.payment?.cheque_path)
      window.open(demande.payment.cheque_path, '_blank');
    else this.toastr.error('Aucun reçu disponible');
  }

  /**
   * Ouvrir la fiche de transaction detaillee
   */
  openTransactionSheet(payment: any): void {
    this.dialog.open(TransactionSheetComponent, {
      width: '1000px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: payment,
      panelClass: 'transaction-sheet-dialog',
    });
  }

  /**
   * Ouvrir la fiche de transaction simple (recu)
   */
  openFicheTransaction(payment: any): void {
    this.dialog.open(FicheTransactionComponent, {
      width: '850px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: payment,
      panelClass: 'fiche-transaction-dialog',
    });
  }

  exportData(): void {
    this.toastr.info('Export en cours de développement');
  }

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

  getFileIcon(file: any): string {
    const type = (file?.mime_type || file?.file_type || '').toLowerCase();
    if (type.includes('pdf')) return 'picture_as_pdf';
    if (type.includes('image')) return 'image';
    return 'insert_drive_file';
  }
}
