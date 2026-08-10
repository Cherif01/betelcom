import {
  Component,
  ViewChild,
  ViewChildren,
  QueryList,
  OnInit,
  OnDestroy,
  AfterViewInit,
  HostListener,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { Subject, interval, of, forkJoin, Observable } from 'rxjs';
import { takeUntil, switchMap, map, catchError } from 'rxjs/operators';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { GoogleChartsModule, ChartType } from 'angular-google-charts';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { StartAchatComponent } from '../../_modal/start-achat/start-achat.component';
import { ViewDetailDemandeComponent } from '../../_modal/view-detail-demande/view-detail-demande.component';
import { RejectDialogComponent } from '../../_modal/reject-dialog/reject-dialog.component';
import { DetailEvolutionProcessComponent } from '../../_modal/detail-evolution-process/detail-evolution-process.component';
import { EditAchatDialogComponent } from '../../_modal/edit-achat-dialog/edit-achat-dialog.component';
import { ViewRequisitionComponent } from '../../_modal/view-requisition/view-requisition.component';
import { NotificationRealtimeService } from '../../_service/NotificationRealtime/notification-realtime.service';

interface TabData {
  data: any[];
  lastUpdate: Date | null;
  loading: boolean;
}

interface Tabs {
  [key: string]: TabData;
  mesDemandes: TabData;
  boiteReception: TabData;
  historique: TabData;
}

interface StatusFilter {
  key: string;
  label: string;
  icon: string;
  color: string;
  count: number;
}

@Component({
  selector: 'app-purchase-order',
  standalone: true,
  imports: [SHARED_IMPORTS, GoogleChartsModule],
  templateUrl: './process-achat.component.html',
  styleUrls: ['./process-achat.component.scss'],
})
export class ProcessAchatComponent implements OnInit, OnDestroy, AfterViewInit {
  displayedColumns: string[] = [
    'no',
    'ref',
    'type',
    'description',
    'service',
    'etat',
    'statut',
    'actions',
  ];
  dataSource = new MatTableDataSource<any>([]);
  currentUser: any = null;
  servicesList: any[] = [];
  selectedTabIndex = 0;
  isMobile = false;
  isTabletOrMobile = false;
  private destroy$ = new Subject<void>();

  @HostListener('window:resize')
  onResize() {
    this.checkScreenSize();
  }

  // Lignes en cours de traitement
  processingRows: Set<number> = new Set();
  processingAction: Map<number, string> = new Map(); // 'accepting' | 'rejecting' | 'sending'

  // Export en cours (PDF/Excel)
  exporting = false;

  // Recherche + filtre type par onglet
  tabSearch: { [tab: number]: string } = { 0: '', 1: '', 2: '' };
  tabTypeFilter: { [tab: number]: { achat: boolean; requisition: boolean } } = {
    0: { achat: true, requisition: true },
    1: { achat: true, requisition: true },
    2: { achat: true, requisition: true },
  };

  // Filtres par statut (dépend de l'onglet)
  selectedStatusFilter = 'all';
  statusFilters: StatusFilter[] = [
    { key: 'all', label: 'Tous', icon: 'list', color: '#6b7280', count: 0 },
    { key: 'draft', label: 'Brouillons', icon: 'edit_note', color: '#6b7280', count: 0 },
    { key: 'soumis', label: 'Soumis', icon: 'send', color: '#3b82f6', count: 0 },
    { key: 'encours', label: 'En cours', icon: 'hourglass_empty', color: '#f59e0b', count: 0 },
    { key: 'valider', label: 'Validées', icon: 'check_circle', color: '#10b981', count: 0 },
    { key: 'rejeter', label: 'Rejetées', icon: 'cancel', color: '#ef4444', count: 0 },
    { key: 'paye', label: 'Payées', icon: 'payments', color: '#8b5cf6', count: 0 },
  ];

  // Clés de filtre autorisées par onglet (les autres sont masquées)
  private readonly filtersByTab: { [key: number]: string[] } = {
    0: ['all', 'draft', 'soumis', 'encours', 'valider', 'rejeter', 'paye'],
    1: ['all', 'soumis', 'encours', 'valider', 'rejeter'],
    2: ['all', 'encours', 'valider', 'rejeter', 'paye'],
  };

  // Filtres visibles pour l'onglet actif
  get visibleStatusFilters(): StatusFilter[] {
    const allowed = this.filtersByTab[this.selectedTabIndex] || this.filtersByTab[0];
    return this.statusFilters.filter(f => allowed.includes(f.key));
  }

  tabs: Tabs = {
    mesDemandes: { data: [], lastUpdate: null, loading: false },
    boiteReception: { data: [], lastUpdate: null, loading: false },
    historique: { data: [], lastUpdate: null, loading: false },
  };

  // Filtres date pour l'onglet Historique
  historiqueDateDebut = '';
  historiqueDateFin = '';
  historiquePeriode: 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom' = 'today';

  readonly historiquePeriodes: { key: 'today' | 'yesterday' | 'week' | 'month' | 'year'; label: string; icon: string }[] = [
    { key: 'today', label: "Aujourd'hui", icon: 'today' },
    { key: 'yesterday', label: 'Hier', icon: 'event' },
    { key: 'week', label: 'Cette semaine', icon: 'date_range' },
    { key: 'month', label: 'Ce mois', icon: 'calendar_month' },
    { key: 'year', label: 'Cette année', icon: 'calendar_today' },
  ];

  // Filtres date pour l'onglet Mes demandes
  mesDemandesDateDebut = '';
  mesDemandesDateFin = '';
  mesDemandesPeriode: 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom' | '' = '';

  @ViewChildren(MatPaginator) paginators!: QueryList<MatPaginator>;
  @ViewChildren(MatSort) sorts!: QueryList<MatSort>;

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private notificationService: NotificationRealtimeService,
  ) {}

  ngAfterViewInit() {
    // Connecter le paginator et le sort après que la vue soit initialisée
    setTimeout(() => {
      this.connectPaginatorAndSort();
    });

    // Reconnecter quand les paginators changent
    this.paginators.changes.subscribe(() => {
      setTimeout(() => this.connectPaginatorAndSort());
    });
  }

  private connectPaginatorAndSort(): void {
    const paginatorsArray = this.paginators.toArray();
    const sortsArray = this.sorts.toArray();

    if (paginatorsArray.length > 0) {
      // Utiliser le paginator correspondant à l'onglet actif
      const currentPaginator =
        paginatorsArray[this.selectedTabIndex] || paginatorsArray[0];
      const currentSort = sortsArray[this.selectedTabIndex] || sortsArray[0];

      this.dataSource.paginator = currentPaginator;
      this.dataSource.sort = currentSort;
    }
  }

  ngOnInit() {
    this.checkScreenSize();
    this.initHistoriqueDateRange();
    this.loadUserAuth();
    this.loadAllServices();
    this.setupAutoRefresh();
    this.listenToNotifications();
  }

  private initHistoriqueDateRange(): void {
    this.setHistoriquePeriode('today', false);
  }

  setMesDemandesPeriode(
    periode: 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom',
    reload = true
  ): void {
    this.mesDemandesPeriode = periode;
    const now = new Date();
    let debut: Date;
    let fin: Date = now;

    switch (periode) {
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
      case 'custom':
      default:
        if (reload) this.reloadMesDemandes();
        return;
    }

    this.mesDemandesDateDebut = this.toInputDate(debut);
    this.mesDemandesDateFin = this.toInputDate(fin);
    if (reload) this.reloadMesDemandes();
  }

  onMesDemandesDateInputChange(): void {
    this.mesDemandesPeriode = 'custom';
    this.reloadMesDemandes();
  }

  private reloadMesDemandes(): void {
    // Applique immédiatement le filtre client-side sur les données déjà en cache
    if (this.selectedTabIndex === 0 && this.tabs.mesDemandes.data.length) {
      this.reapplyFilters();
    }
    // Puis refetch en arrière-plan pour synchroniser avec l'API
    this.loadTabData(0, true);
  }

  private getMesDemandesParams(): any {
    const params: any = {};
    if (this.mesDemandesDateDebut) params.date_debut = this.mesDemandesDateDebut;
    if (this.mesDemandesDateFin) params.date_fin = this.mesDemandesDateFin;
    return params;
  }

  private parseISODate(value: string): Date | null {
    if (!value) return null;
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  setHistoriquePeriode(
    periode: 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom',
    reload = true
  ): void {
    this.historiquePeriode = periode;
    const now = new Date();
    let debut: Date;
    let fin: Date = now;

    switch (periode) {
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
        // Lundi de la semaine courante
        const day = now.getDay(); // 0 = dimanche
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
      case 'custom':
      default:
        // Conserver les dates actuelles
        if (reload) this.onHistoriqueDateChange();
        return;
    }

    this.historiqueDateDebut = this.toInputDate(debut);
    this.historiqueDateFin = this.toInputDate(fin);
    if (reload) this.onHistoriqueDateChange();
  }

  onHistoriqueDateInputChange(): void {
    this.historiquePeriode = 'custom';
    this.onHistoriqueDateChange();
  }

  private toInputDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  private getHistoriqueParams(): any {
    const params: any = {};
    if (this.historiqueDateDebut) params.date_debut = this.historiqueDateDebut;
    if (this.historiqueDateFin) params.date_fin = this.historiqueDateFin;
    return params;
  }

  onHistoriqueDateChange(): void {
    // Applique immédiatement le filtre client-side sur les données déjà en cache
    if (this.selectedTabIndex === 2 && this.tabs.historique.data.length) {
      this.reapplyFilters();
    }
    // Puis refetch en arrière-plan pour synchroniser avec l'API
    this.loadTabData(2, true);
  }

  private listenToNotifications(): void {
    this.notificationService.onNewNotification
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.loadAllTabsData();
      });
  }

  checkScreenSize() {
    const w = window.innerWidth;
    this.isMobile = w < 768;
    this.isTabletOrMobile = w < 1024;
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onTabChange(index: number) {
    this.selectedTabIndex = index;
    // Reset le filtre de statut si non disponible dans le nouvel onglet
    const allowed = this.filtersByTab[index] || this.filtersByTab[0];
    if (!allowed.includes(this.selectedStatusFilter)) {
      this.selectedStatusFilter = 'all';
    }
    this.loadTabData(index);
    // Reconnecter le paginator pour le nouvel onglet
    setTimeout(() => this.connectPaginatorAndSort());
  }

  loadTabData(tabIndex: number, forceRefresh = false) {
    const tabKey = this.getTabKey(tabIndex);
    const tab = this.tabs[tabKey as keyof typeof this.tabs];

    // Si données déjà chargées, afficher immédiatement sans spinner
    if (tab.data.length > 0) {
      const filteredData = this.filterTabData(tab.data, tabIndex);
      this.updateStatusFilterCounts(filteredData);
      this.applyStatusFilter(filteredData);
      // Rafraîchir en arrière-plan si nécessaire
      if (forceRefresh || !tab.lastUpdate) {
        this.loadTabDataBackground(tabIndex);
      }
      return;
    }

    // Premier chargement uniquement - afficher le spinner
    tab.loading = true;
    const endpoint = this.getEndpointForTab(tabIndex);
    const params = this.getParamsForTab(tabIndex);
    const useCache = tabIndex !== 2 && tabIndex !== 0;

    this.service.getall('portail', endpoint, true, params, useCache).subscribe({
      next: (response) => {
        const data = response.data || [];
        tab.data = data;
        tab.lastUpdate = new Date();
        tab.loading = false;
        const filteredData = this.filterTabData(data, tabIndex);
        this.updateStatusFilterCounts(filteredData);
        this.applyStatusFilter(filteredData);
      },
      error: () => {
        tab.loading = false;
      },
    });
  }

  // Filtrer les demandes selon le niveau de service (DGA/DG)
  private filterByServiceLevel(data: any[], tabIndex: number): any[] {
    // Appliquer le filtrage seulement pour la "Boîte de réception" (tab 1)
    if (tabIndex !== 1) {
      return data;
    }

    return data.filter((item: any) => this.isCurrentServiceMine(item));
  }

  // Filtre combiné client-side selon l'onglet actif
  private filterTabData(data: any[], tabIndex: number): any[] {
    if (tabIndex === 1) return this.filterByServiceLevel(data, tabIndex);
    return data;
  }

  private getParamsForTab(tabIndex: number): any {
    if (tabIndex === 0) return this.getMesDemandesParams();
    if (tabIndex === 2) return this.getHistoriqueParams();
    return undefined;
  }

  // Chargement en arrière-plan sans spinner
  private loadTabDataBackground(tabIndex: number) {
    const tabKey = this.getTabKey(tabIndex);
    const tab = this.tabs[tabKey as keyof typeof this.tabs];
    const endpoint = this.getEndpointForTab(tabIndex);
    const params = this.getParamsForTab(tabIndex);

    this.service.getallFresh('portail', endpoint, true, params).subscribe({
      next: (response) => {
        const data = response.data || [];
        // Mettre à jour seulement si les données ont changé
        if (JSON.stringify(tab.data) !== JSON.stringify(data)) {
          tab.data = data;
          tab.lastUpdate = new Date();
          if (tabIndex === this.selectedTabIndex) {
            const filteredData = this.filterTabData(data, tabIndex);
            this.updateStatusFilterCounts(filteredData);
            this.applyStatusFilter(filteredData);
          }
        }
      },
      error: () => {},
    });
  }

  getTabKey(index: number): string {
    const keys = ['mesDemandes', 'boiteReception', 'historique'];
    return keys[index];
  }

  getEndpointForTab(tabIndex: number): string {
    const endpoints = ['init-demandes', 'init-demandes/en-attente', 'init-demandes/historique'];
    return endpoints[tabIndex];
  }

  getTabCount(tabIndex: number): number {
    const tabKey = this.getTabKey(tabIndex);
    const tab = this.tabs[tabKey as keyof typeof this.tabs];

    // Pour la boîte de réception (tab 1), retourner le compte filtré
    if (tabIndex === 1) {
      return this.filterTabData(tab.data, tabIndex).length;
    }

    return tab.data.length;
  }

  isTabLoading(tabIndex: number): boolean {
    const tabKey = this.getTabKey(tabIndex);
    return this.tabs[tabKey as keyof typeof this.tabs].loading;
  }

  setupAutoRefresh() {
    interval(600000)
      .pipe(
        takeUntil(this.destroy$),
        switchMap(() => {
          if (this.selectedTabIndex >= 3) return of(null);
          const idx = this.selectedTabIndex;
          const params = this.getParamsForTab(idx);
          return this.service.getall(
            'portail',
            this.getEndpointForTab(idx),
            true,
            params,
            idx !== 2 && idx !== 0,
          );
        }),
      )
      .subscribe({
        next: (response: any) => {
          if (response?.data) {
            const tabKey = this.getTabKey(this.selectedTabIndex);
            const tab = this.tabs[tabKey];
            const oldLength = tab.data.length;

            // Afficher toutes les demandes sans filtre de statut
            const newData = response.data;

            if (JSON.stringify(tab.data) !== JSON.stringify(newData)) {
              tab.data = newData;
              tab.lastUpdate = new Date();
              const filteredData = this.filterTabData(newData, this.selectedTabIndex);
              this.updateStatusFilterCounts(filteredData);
              this.applyStatusFilter(filteredData);

              if (
                this.selectedTabIndex === 1 &&
                response.data.length > oldLength
              ) {
                const newCount = response.data.length - oldLength;
                this.toastr.info(
                  `${newCount} nouvelle${newCount > 1 ? 's' : ''} demande${
                    newCount > 1 ? 's' : ''
                  } reçue${newCount > 1 ? 's' : ''}`,
                  'Mise à jour',
                );
              }
            }
          }
        },
        error: () => {},
      });
  }

  refreshCurrentTab() {
    this.loadTabData(this.selectedTabIndex, true);
  }

  loadUserAuth() {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.currentUser = res.data;
        // Charger les données de tous les onglets au démarrage
        this.loadAllTabsData();
      },
      error: () => {
        this.toastr.error('Erreur de chargement des données utilisateur');
      },
    });
  }

  // Charger les données de tous les onglets au démarrage
  loadAllTabsData() {
    // Charger "Mes demandes" (tab 0)
    this.loadTabDataSilent(0);
    // Charger "Boîte de réception" (tab 1)
    this.loadTabDataSilent(1);
    // Charger "Historique" (tab 2)
    this.loadTabDataSilent(2);
  }

  // Chargement silencieux des données d'un onglet (sans affecter le dataSource actif)
  loadTabDataSilent(tabIndex: number) {
    const tabKey = this.getTabKey(tabIndex);
    const tab = this.tabs[tabKey as keyof typeof this.tabs];
    const endpoint = this.getEndpointForTab(tabIndex);
    const params = this.getParamsForTab(tabIndex);
    const useCache = tabIndex !== 2 && tabIndex !== 0;

    // Ne pas montrer le spinner - chargement silencieux
    this.service.getall('portail', endpoint, true, params, useCache).subscribe({
      next: (response) => {
        const data = response.data || [];
        tab.data = data;
        tab.lastUpdate = new Date();
        tab.loading = false;
        // Mettre à jour le dataSource seulement si c'est l'onglet actif
        if (tabIndex === this.selectedTabIndex) {
          const filteredData = this.filterTabData(data, tabIndex);
          this.updateStatusFilterCounts(filteredData);
          this.applyStatusFilter(filteredData);
        }
      },
      error: () => {
        tab.loading = false;
      },
    });
  }

  loadAllServices() {
    this.service.getall('settings', 'services').subscribe({
      next: (res: any) => (this.servicesList = res.data),
      error: () => {},
    });
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  isCreator(element: any): boolean {
    return (
      this.currentUser &&
      element.createdBy &&
      element.createdBy.id === this.currentUser.id
    );
  }

  isServiceAchat(): boolean {
    return this.currentUser?.services?.some(
      (srv: any) => this.normalizeServiceName(srv?.libelle) === 'ACHAT',
    );
  }

  // Normalise un libellé de service (uppercase, sans accents, trim, "SERVICE " retiré)
  private normalizeServiceName(label: any): string {
    return (label || '')
      .toString()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toUpperCase()
      .trim()
      .replace(/^SERVICE\s+/, '')
      .replace(/\s+/g, ' ');
  }

  // Vrai si le libellé normalisé correspond à un DGA
  private isDGALabel(name: string): boolean {
    return (
      name === 'DGA' ||
      name.includes('DIRECTEUR GENERAL ADJOINT') ||
      name.includes('DIRECTION GENERALE ADJOINTE')
    );
  }

  // Vrai si le libellé normalisé correspond à un DG (et pas un DGA)
  private isDGLabel(name: string): boolean {
    if (this.isDGALabel(name)) return false;
    return (
      name === 'DG' ||
      name.includes('DIRECTEUR GENERAL') ||
      name.includes('DIRECTION GENERALE')
    );
  }

  isCurrentServiceMine(element: any): boolean {
    const current = element?.currentService;
    if (!current) return false;

    const userServices = this.currentUser?.services || [];
    if (userServices.length === 0) return false;

    const currentId = current.id;
    const currentName = this.normalizeServiceName(current.libelle);

    const userNames: string[] = userServices.map((srv: any) =>
      this.normalizeServiceName(srv?.libelle)
    );

    // Cas particulier : bien distinguer DG et DGA pour éviter tout chevauchement
    if (this.isDGALabel(currentName)) {
      return userNames.some((n) => this.isDGALabel(n));
    }
    if (this.isDGLabel(currentName)) {
      return userNames.some((n) => this.isDGLabel(n));
    }

    // Pour tous les autres services (Contrôle de Gestion, Achat, DAF, DT, etc.) :
    // correspondance par ID OU par libellé normalisé (tolérant accents/casse/préfixe SERVICE)
    return userServices.some((srv: any) => {
      if (currentId && srv?.id === currentId) return true;
      const name = this.normalizeServiceName(srv?.libelle);
      return !!name && name === currentName;
    });
  }

  // Vérifier si l'utilisateur est DGA
  isDGA(): boolean {
    return this.currentUser?.services?.some((srv: any) =>
      this.isDGALabel(this.normalizeServiceName(srv?.libelle))
    );
  }

  // Vérifier si l'utilisateur est DG
  isDG(): boolean {
    return this.currentUser?.services?.some((srv: any) =>
      this.isDGLabel(this.normalizeServiceName(srv?.libelle))
    );
  }

  isAdmin(): boolean {
    const role = this.currentUser?.role?.toLowerCase();
    return role === 'admin' || role === 'super_admin';
  }

  canCreateDemande(): boolean {
    // Autoriser tout le monde à créer des demandes, y compris le service ACHAT
    return true;
  }

  /**
   * Peut modifier dans "Mes demandes":
   * - Seul le SERVICE ACHAT peut modifier les demandes d'ACHAT (brouillons)
   * - Les autres utilisateurs ne peuvent pas modifier
   */
  canEdit(element: any): boolean {
    // Seul le SERVICE ACHAT peut modifier les demandes d'ACHAT en brouillon
    if (element.type_demande === 'ACHAT') {
      return this.isServiceAchat() && element.status === 'draft';
    }
    // Pour les RÉQUISITIONS, pas de modification
    return false;
  }

  /**
   * Peut modifier dans "Boîte de réception":
   * - Le service ACHAT peut ajouter les prix et fichiers aux demandes d'ACHAT soumises
   * - Uniquement si le statut est 'en attente' (pas encore validé)
   */
  canEditInBoiteReception(element: any): boolean {
    return (
      this.isServiceAchat() &&
      element.status === 'soumis' &&
      element.type_demande === 'ACHAT' &&
      this.isCurrentServiceMine(element) &&
      this.getLastStatus(element) === 'en attente'
    );
  }

  /**
   * Peut supprimer:
   * - Le créateur peut supprimer ses brouillons
   * - Une fois soumis, on ne peut plus supprimer
   */
  canDelete(element: any): boolean {
    return this.isCreator(element) && element.status === 'draft';
  }

  canValidate(element: any): boolean {
    // Vérifier d'abord si c'est le service de l'utilisateur
    if (!this.isCurrentServiceMine(element)) {
      return false;
    }

    const status = this.getLastStatus(element).toLowerCase().trim();

    // Liste des statuts qui indiquent que l'action a déjà été prise
    const alreadyProcessedStatuses = ['accepter', 'accepté', 'valider', 'validé', 'rejeter', 'rejeté', 'paye', 'payé', 'terminé', 'termine'];

    // Si le statut indique déjà une action prise, ne pas permettre la validation
    if (alreadyProcessedStatuses.includes(status)) {
      return false;
    }

    // Pour tous les autres statuts (en attente, pending, vide, etc.), permettre la validation
    return true;
  }

  canTerminate(element: any): boolean {
    const status = this.getLastStatus(element);
    return (
      this.isAdmin() &&
      this.isCurrentServiceMine(element) &&
      (status === 'accepter' || status === 'valider')
    );
  }

  canSend(element: any): boolean {
    const status = this.getLastStatus(element);
    return this.isCurrentServiceMine(element) && status === 'accepter';
  }

  // Nouvelle fonction pour vérifier si on peut soumettre depuis le tableau
  canSubmitFromTable(element: any): boolean {
    return (
      this.isCreator(element) &&
      element.status === 'draft' &&
      element.details &&
      element.details.length > 0
    );
  }

  getLastStatus(element: any): string {
    return element.currentService?.status || '';
  }

  addDemande(type: string) {
    // Vérification pour ACHAT seulement

    // RÉQUISITION accessible pour tous
    this.dialog
      .open(StartAchatComponent, {
        width: '1200px',
        maxWidth: '1400px',
        height: 'auto',
        maxHeight: '90vh',
        data: { type: type, mode: 'create' },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) this.refreshCurrentTab();
      });
  }

  editRequete(element: any) {
    // Seul le SERVICE ACHAT peut modifier
    if (!this.isServiceAchat()) {
      this.toastr.warning(
        "Seul le SERVICE ACHAT peut modifier les demandes d'achat",
        'Accès refusé',
      );
      return;
    }

    if (this.selectedTabIndex === 0) {
      // Tab "Mes demandes" - Modifier les brouillons
      if (!this.canEdit(element)) {
        this.toastr.warning(
          'Cette demande ne peut pas être modifiée',
          'Accès refusé',
        );
        return;
      }
    } else if (this.selectedTabIndex === 1) {
      // Tab "Boîte de réception" - Ajouter prix + fichiers
      if (!this.canEditInBoiteReception(element)) {
        this.toastr.warning(
          'Cette demande ne peut plus être modifiée',
          'Accès refusé',
        );
        return;
      }
    }

    this.dialog
      .open(EditAchatDialogComponent, {
        width: 'auto',
        maxWidth: '90vw',
        disableClose: true,
        data: { ...element, editMode: 'service_achat' },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) this.refreshCurrentTab();
      });
  }

  viewDetails(element: any) {
    if (element.type_demande !== 'ACHAT') {
      this.dialog
        .open(ViewRequisitionComponent, {
          width: '900px',
          maxWidth: '95vw',
          data: element,
        })
        .afterClosed()
        .subscribe((result) => {
          if (result?.updated) {
            this.refreshCurrentTab();
          }
        });
    } else {
      this.dialog
        .open(ViewDetailDemandeComponent, {
          width: '900px',
          maxWidth: '95vw',
          data: element,
        })
        .afterClosed()
        .subscribe((result) => {
          if (result?.updated) {
            this.refreshCurrentTab();
          }
        });
    }
  }

  viewEvolution(element: any) {
    this.dialog.open(DetailEvolutionProcessComponent, {
      height: '90vh',
      width: '1440px',
      data: element,
    });
  }

  // Nouvelle fonction pour soumettre depuis le tableau
  submitFromTable(element: any): void {
    if (!this.canSubmitFromTable(element)) {
      this.toastr.warning(
        'Cette demande ne peut pas être soumise',
        'Action impossible',
      );
      return;
    }

    this.service
      .getInURL('portail', 'init-demandes/soumettre', element.id)
      .subscribe({
        next: (response: any) => {
          if (response.status === 1) {
            this.toastr.success(
              response.message || 'Demande soumise avec succès',
              'Succès',
            );
            this.refreshCurrentTab();
          } else {
            this.toastr.error(
              response.message || 'Erreur de soumission',
              'Erreur',
            );
          }
        },
        error: (err: any) => {
          this.toastr.error(
            err?.error?.message || 'Erreur lors de la soumission',
            'Erreur',
          );
        },
      });
  }

  deleteFunction(dataID: any) {
    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        data: {
          title: 'Suppression demandée',
          message: 'Voulez-vous vraiment supprimer cette demande ?',
          messageNo: 'Annuler',
          messageYes: 'Confirmer',
        },
      })
      .afterClosed()
      .subscribe((confirmed: any) => {
        if (confirmed) {
          this.service.delete('portail', 'init-demandes', dataID).subscribe({
            next: (response: any) => {
              if (response.status === 1) {
                this.toastr.success(response.message, 'Succès');
                this.refreshCurrentTab();
              } else {
                this.toastr.info(response.message, 'Information');
              }
            },
            error: () => {
              this.toastr.error('Erreur lors de la suppression', 'Erreur');
            },
          });
        }
      });
  }

  // Vérifier si une ligne est en cours de traitement
  isRowProcessing(id: number): boolean {
    return this.processingRows.has(id);
  }

  // Obtenir l'action en cours pour une ligne
  getProcessingAction(id: number): string {
    return this.processingAction.get(id) || '';
  }

  // Démarrer le traitement d'une ligne
  private startProcessing(id: number, action: string): void {
    this.processingRows.add(id);
    this.processingAction.set(id, action);
  }

  // Arrêter le traitement d'une ligne
  private stopProcessing(id: number): void {
    this.processingRows.delete(id);
    this.processingAction.delete(id);
  }

  accepterDemande(element: any) {
    if (!this.canValidate(element)) {
      this.toastr.warning(
        "Vous n'êtes pas habilité à valider cette demande",
        'Accès refusé',
      );
      return;
    }

    // Démarrer le loader sur la ligne
    this.startProcessing(element.id, 'accepting');

    this.service
      .getInURL(
        'portail',
        'init-demandes/approve',
        element.currentService.evolution_id,
        true, // skipLoader - pas de spinner global
      )
      .subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success(
              'Demande acceptée avec succès',
              'Validation réussie',
            );
            // Envoyer automatiquement au service suivant
            this.envoyerDemandeAuto(element);
          } else {
            this.stopProcessing(element.id);
            this.toastr.error(res.message, 'Erreur');
          }
        },
        error: () => {
          this.stopProcessing(element.id);
          this.toastr.error('Erreur lors de la validation', 'Erreur');
        },
      });
  }

  // Envoi automatique après acceptation
  private envoyerDemandeAuto(element: any): void {
    this.processingAction.set(element.id, 'sending');

    this.service
      .getInURL('portail', 'init-demandes/send', element.id, true)
      .subscribe({
        next: (response: any) => {
          if (response.status === 1) {
            this.toastr.success('Demande envoyée au service suivant', 'Succès');
          }
          // Délai pour montrer l'animation avant de rafraîchir
          setTimeout(() => {
            this.stopProcessing(element.id);
            this.refreshCurrentTab();
          }, 1500);
        },
        error: () => {
          setTimeout(() => {
            this.stopProcessing(element.id);
            this.refreshCurrentTab();
          }, 1500);
        },
      });
  }

  rejeterDemande(element: any): void {
    if (!this.canValidate(element)) {
      this.toastr.warning(
        "Vous n'êtes pas habilité à rejeter cette demande",
        'Accès refusé',
      );
      return;
    }

    this.dialog
      .open(RejectDialogComponent, {
        width: '600px',
        maxWidth: '95vw',
        disableClose: true,
        data: { demande: element },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result && result.motif) {
          // Démarrer le loader sur la ligne
          this.startProcessing(element.id, 'rejecting');

          const payload = {
            motif: result.motif,
          };
          this.service
            .create(
              'portail',
              `init-demandes/reject/${element.currentService.evolution_id}`,
              payload,
              true, // skipLoader - pas de spinner global
            )
            .subscribe({
              next: (res: any) => {
                if (res.status === 1) {
                  this.toastr.success(res.message, 'Rejet confirmé');
                  // Délai pour montrer l'animation avant de rafraîchir
                  setTimeout(() => {
                    this.stopProcessing(element.id);
                    this.refreshCurrentTab();
                  }, 1500);
                } else {
                  this.stopProcessing(element.id);
                  this.toastr.error(res.message, 'Erreur');
                }
              },
              error: () => {
                this.stopProcessing(element.id);
                this.toastr.error('Erreur lors du rejet', 'Erreur');
              },
            });
        }
      });
  }

  envoyerDemande(element: any) {
    if (!this.canSend(element)) {
      this.toastr.warning(
        "Vous n'êtes pas habilité à envoyer cette demande",
        'Accès refusé',
      );
      return;
    }

    this.service
      .getInURL('portail', 'init-demandes/send', element.id)
      .subscribe({
        next: (response: any) => {
          if (response.status === 1) {
            this.toastr.success(response.message, 'Succès');
            this.refreshCurrentTab();
          } else {
            this.toastr.info(response.message, 'Erreur');
          }
        },
        error: () => {
          this.toastr.error("Erreur lors de l'envoi", 'Erreur');
        },
      });
  }

  // ============ FILTRES PAR STATUT ============

  // Normalise is_paid (peut arriver en string ou number depuis l'API)
  private isPaid(d: any): boolean {
    return Number(d?.is_paid) === 2;
  }

  // Normalise etat (trim + lowercase pour éviter les faux négatifs)
  private etat(d: any): string {
    return (d?.etat || '').toString().trim().toLowerCase();
  }

  // Normalise status
  private status(d: any): string {
    return (d?.status || '').toString().trim().toLowerCase();
  }

  // Mettre à jour les compteurs des filtres selon l'onglet actif
  // - Historique (tab 2): filtre uniquement sur d.etat / d.is_paid
  // - Autres onglets: combine d.status + d.etat
  updateStatusFilterCounts(data: any[]): void {
    const isHistorique = this.selectedTabIndex === 2;
    const dateRange = this.getActiveDateRange();

    // Reset tous les compteurs
    this.statusFilters.forEach(f => f.count = 0);

    data.forEach((d: any) => {
      // Skip si hors de la plage de dates active
      if (dateRange.start !== null || dateRange.end !== null) {
        const ts = this.demandeDayTs(d);
        if (ts === null) return;
        if (dateRange.start !== null && ts < dateRange.start) return;
        if (dateRange.end !== null && ts > dateRange.end) return;
      }

      // Total
      this.statusFilters[0].count++;

      const etat = this.etat(d);
      const status = this.status(d);
      const paid = this.isPaid(d);

      if (isHistorique) {
        // Historique : on ignore d.status, on ne classe que par état final
        if (paid) {
          this.statusFilters[6].count++;
        } else if (etat === 'valider') {
          this.statusFilters[4].count++;
        } else if (etat === 'rejeter') {
          this.statusFilters[5].count++;
        } else if (etat === 'encours') {
          this.statusFilters[3].count++;
        }
        return;
      }

      // Mes demandes / Boîte de réception
      if (status === 'draft') {
        this.statusFilters[1].count++;
      } else if (status === 'soumis' && etat !== 'valider' && etat !== 'rejeter') {
        this.statusFilters[2].count++;
      }
      if (etat === 'encours') {
        this.statusFilters[3].count++;
      }
      if (etat === 'valider' && !paid) {
        this.statusFilters[4].count++;
      }
      if (etat === 'rejeter') {
        this.statusFilters[5].count++;
      }
      if (paid) {
        this.statusFilters[6].count++;
      }
    });
  }

  // Parser la date de création d'une demande (accepte "dd-MM-yyyy HH:mm:ss" ou ISO).
  // Retourne le timestamp du DÉBUT du jour (00:00) pour comparaison inclusive.
  private demandeDayTs(d: any): number | null {
    const raw = d?.created_at;
    if (!raw) return null;

    // Format "dd-MM-yyyy HH:mm:ss" ou "dd-MM-yyyy HH:mm"
    const m = String(raw).match(/^(\d{2})-(\d{2})-(\d{4})/);
    if (m) {
      const day = Number(m[1]);
      const month = Number(m[2]) - 1;
      const year = Number(m[3]);
      return new Date(year, month, day).getTime();
    }

    // ISO ou autre : parse standard puis normalise au début du jour
    const dt = new Date(raw);
    if (isNaN(dt.getTime())) return null;
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  }

  // Retourne l'intervalle actif [début, fin] pour l'onglet, ou null si aucun filtre
  private getActiveDateRange(): { start: number | null; end: number | null } {
    if (this.selectedTabIndex === 0) {
      return {
        start: this.mesDemandesDateDebut ? this.parseISODate(this.mesDemandesDateDebut)?.getTime() ?? null : null,
        end: this.mesDemandesDateFin ? this.parseISODate(this.mesDemandesDateFin)?.getTime() ?? null : null,
      };
    }
    if (this.selectedTabIndex === 2) {
      return {
        start: this.historiqueDateDebut ? this.parseISODate(this.historiqueDateDebut)?.getTime() ?? null : null,
        end: this.historiqueDateFin ? this.parseISODate(this.historiqueDateFin)?.getTime() ?? null : null,
      };
    }
    return { start: null, end: null };
  }

  // Appliquer le filtre de statut selon l'onglet actif (+ recherche + type + dates)
  applyStatusFilter(data: any[]): void {
    const isHistorique = this.selectedTabIndex === 2;
    const search = (this.tabSearch[this.selectedTabIndex] || '').trim().toLowerCase();
    const typeFilter = this.tabTypeFilter[this.selectedTabIndex] || { achat: true, requisition: true };
    const dateRange = this.getActiveDateRange();

    const filtered = data.filter((d: any) => {
      const etat = this.etat(d);
      const status = this.status(d);
      const paid = this.isPaid(d);

      // ---- 0. Filtre par plage de dates (Mes demandes / Historique) ----
      if (dateRange.start !== null || dateRange.end !== null) {
        const ts = this.demandeDayTs(d);
        if (ts === null) return false;
        if (dateRange.start !== null && ts < dateRange.start) return false;
        if (dateRange.end !== null && ts > dateRange.end) return false;
      }

      // ---- 1. Filtre par type de demande ----
      const type = (d?.type_demande || '').toString().toUpperCase();
      if (type === 'ACHAT' && !typeFilter.achat) return false;
      if (type === 'REQUISITION' && !typeFilter.requisition) return false;

      // ---- 2. Recherche texte (id, ref, description, service, créateur) ----
      if (search) {
        const haystack = [
          d.id,
          d.reference,
          d.description,
          d?.currentService?.libelle,
          d?.createdBy?.name,
          d?.created_by?.name,
          d?.destiner,
          type,
        ]
          .filter((v) => v !== null && v !== undefined)
          .map((v) => v.toString().toLowerCase())
          .join(' | ');
        if (!haystack.includes(search)) return false;
      }

      // ---- 3. Filtre statut ----
      if (this.selectedStatusFilter === 'all') return true;

      if (isHistorique) {
        switch (this.selectedStatusFilter) {
          case 'encours': return etat === 'encours' && !paid;
          case 'valider': return etat === 'valider' && !paid;
          case 'rejeter': return etat === 'rejeter';
          case 'paye':    return paid;
          default:        return true;
        }
      }

      switch (this.selectedStatusFilter) {
        case 'draft':   return status === 'draft';
        case 'soumis':  return status === 'soumis' && etat !== 'valider' && etat !== 'rejeter';
        case 'encours': return etat === 'encours';
        case 'valider': return etat === 'valider' && !paid;
        case 'rejeter': return etat === 'rejeter';
        case 'paye':    return paid;
        default:        return true;
      }
    });

    this.dataSource.data = filtered;
    // Recalcule les analytics à partir des données filtrées
    this.computeAnalytics();
  }

  // Réappliquer tous les filtres (statut + recherche + type) sur les données de l'onglet actif
  reapplyFilters(): void {
    const tabIndex = this.selectedTabIndex;
    const tabKey = this.getTabKey(tabIndex);
    const tab = this.tabs[tabKey as keyof typeof this.tabs];
    const filtered = this.filterTabData(tab.data, tabIndex);
    this.updateStatusFilterCounts(filtered);
    this.applyStatusFilter(filtered);
  }

  onTabSearchChange(): void {
    this.reapplyFilters();
  }

  toggleTypeFilter(kind: 'achat' | 'requisition'): void {
    const f = this.tabTypeFilter[this.selectedTabIndex];
    f[kind] = !f[kind];
    // Au moins un des deux doit rester actif
    if (!f.achat && !f.requisition) {
      f[kind] = true;
      return;
    }
    this.reapplyFilters();
  }

  isTypeFilterActive(kind: 'achat' | 'requisition'): boolean {
    return !!this.tabTypeFilter[this.selectedTabIndex]?.[kind];
  }

  // Changer le filtre de statut
  setStatusFilter(filterKey: string): void {
    this.selectedStatusFilter = filterKey;
    const tabIndex = this.selectedTabIndex;
    const tabKey = this.getTabKey(tabIndex);
    const tab = this.tabs[tabKey as keyof typeof this.tabs];
    const filtered = this.filterTabData(tab.data, tabIndex);
    this.applyStatusFilter(filtered);
  }

  onStatusFilterChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.setStatusFilter(value);
  }

  // Reprendre une demande rejetée (remettre en brouillon)
  reprendreDemande(element: any): void {
    if (element.etat !== 'rejeter') {
      this.toastr.warning('Cette demande ne peut pas être reprise', 'Action impossible');
      return;
    }

    this.startProcessing(element.id, 'resuming');

    this.service.getInURL('portail', 'init-demandes/reprendre', element.id, true).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success('Demande remise en brouillon. Vous pouvez la modifier et la soumettre à nouveau.', 'Succès');
          setTimeout(() => {
            this.stopProcessing(element.id);
            this.refreshCurrentTab();
          }, 1000);
        } else {
          this.stopProcessing(element.id);
          this.toastr.error(res.message || 'Erreur lors de la reprise', 'Erreur');
        }
      },
      error: (err) => {
        this.stopProcessing(element.id);
        this.toastr.error(err?.error?.message || 'Erreur lors de la reprise de la demande', 'Erreur');
      },
    });
  }

  // Vérifier si on peut reprendre une demande
  canReprendre(element: any): boolean {
    return this.isCreator(element) && element.etat === 'rejeter';
  }

  getStatusClass(status: string): string {
    const statusMap: any = {
      draft: 'status-encours',
      soumis: 'status-rejeter',
      terminé: 'status-valider',
    };
    return statusMap[status] || 'status-default';
  }

  getStatusIcon(status: string): string {
    const iconMap: any = {
      draft: 'edit',
      soumis: 'send',
      'en cours': 'sync',
      terminé: 'check_circle',
    };
    return iconMap[status] || 'info';
  }

  getEtatClass(element: any): string {
    const etat = (
      this.getEtatLabel(element) ||
      element.etat ||
      ''
    ).toLowerCase();

    switch (etat) {
      case 'en attente':
      case 'encours':
        return 'etat-waiting';

      case 'accepter':
      case 'valider':
        return 'etat-success';

      case 'rejeter':
        return 'etat-danger';

      default:
        return 'etat-default';
    }
  }

  getEtatIcon(element: any): string {
    const lastStatus = this.getLastStatus(element);
    const iconMap: any = {
      'en attente': 'schedule',
      accepter: 'check_circle',
      valider: 'check_circle',
      rejeter: 'cancel',
      encours: 'hourglass_empty',
    };
    return iconMap[lastStatus] || 'help';
  }

  getStatusBadgeClass(element: any): string {
    const status = this.getEtatLabel(element).toLowerCase();

    if (status.includes('attente')) return 'status-warning';
    if (status.includes('accepté') || status.includes('validé'))
      return 'status-success';
    if (status.includes('rejeté')) return 'status-danger';

    return 'status-info';
  }

  getEtatLabel(element: any): string {
    const lastStatus = this.getLastStatus(element);
    const labelMap: any = {
      'en attente': 'En attente',
      accepter: 'Acceptée',
      rejeter: 'Rejetée',
    };
    return labelMap[lastStatus] || element.etat || '';
  }

  getServiceName(element: any): string {
    // Si la demande est payée, afficher "Terminé"
    if (element.is_paid === 2) {
      return 'Terminé';
    }
    return element.currentService?.libelle || element.destiner || '-';
  }

  // Obtenir le label du statut avec gestion de is_paid
  getStatutLabel(element: any): string {
    // Vérifier is_paid en priorité
    if (element.is_paid === 2) {
      return 'Payé';
    }
    if (element.is_paid === 1) {
      return 'Confirmé';
    }
    // Vérifier si rejeté
    if (element.etat === 'rejeter' || element.status === 'rejeter') {
      return 'Rejeté - À reprendre';
    }
    // Vérifier l'état validé
    if (element.etat === 'valider' || element.status === 'valider') {
      return 'En attente de paiement';
    }
    // Statuts par défaut
    if (element.status === 'draft') {
      return 'Brouillon';
    }
    if (element.status === 'soumis') {
      return 'Soumis';
    }
    if (element.status === 'terminé') {
      return 'Terminé';
    }
    return element.status || '';
  }

  // Obtenir la classe CSS du statut
  getStatutClass(element: any): string {
    if (element.is_paid === 2) {
      return 'status-paye';
    }
    if (element.is_paid === 1) {
      return 'status-confirme';
    }
    if (element.etat === 'rejeter' || element.status === 'rejeter') {
      return 'status-rejete';
    }
    if (element.etat === 'valider' || element.status === 'valider') {
      return 'status-attente-paiement';
    }
    if (element.status === 'draft') {
      return 'status-draft';
    }
    if (element.status === 'soumis') {
      return 'status-soumis';
    }
    if (element.status === 'terminé') {
      return 'status-termine';
    }
    return '';
  }

  // Obtenir l'icône du statut
  getStatutIcon(element: any): string {
    if (element.is_paid === 2) {
      return 'payments';
    }
    if (element.is_paid === 1) {
      return 'verified';
    }
    if (element.etat === 'rejeter' || element.status === 'rejeter') {
      return 'replay';
    }
    if (element.etat === 'valider' || element.status === 'valider') {
      return 'hourglass_top';
    }
    if (element.status === 'draft') {
      return 'edit_note';
    }
    if (element.status === 'soumis') {
      return 'send';
    }
    if (element.status === 'terminé') {
      return 'check_circle';
    }
    return 'info';
  }

  // ============ ANALYTICS "IA" (calculés à partir des données du tab actif) ============

  // Types de graphiques Google Charts
  readonly pieChartType = ChartType.PieChart;
  readonly columnChartType = ChartType.ColumnChart;

  // ---- États mémoïsés (pour éviter de créer de nouveaux tableaux/objets à
  // chaque digest Angular, ce qui provoquerait des boucles de change detection
  // avec google-charts).
  analyticsTotal = 0;
  analyticsByType: { achat: number; requisition: number } = { achat: 0, requisition: 0 };
  analyticsByStatus = { valider: 0, rejeter: 0, encours: 0, paye: 0, autres: 0 };
  analyticsValidationRate = 0;
  analyticsRejectionRate = 0;
  analyticsTopService: { name: string; count: number } | null = null;
  analyticsAiInsight = 'Aucune donnée à analyser.';
  chartTypeData: (string | number)[][] = [['Aucune donnée', 0]];
  chartStatusData: (string | number)[][] = [['Aucune donnée', 0]];
  chartHistoData: (string | number)[][] = [['—', 0]];

  readonly chartTypeOptions = {
    pieHole: 0.55,
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#2563eb', '#C2410C'],
    backgroundColor: 'transparent',
    chartArea: { width: '90%', height: '75%' },
    pieSliceTextStyle: { fontSize: 11, fontName: 'Inter', color: '#fff' },
    animation: { startup: true, duration: 700, easing: 'out' },
  };

  readonly chartStatusOptions = {
    pieHole: 0.55,
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#059669', '#8B5CF6', '#F59E0B', '#DC2626', '#94A3B8'],
    backgroundColor: 'transparent',
    chartArea: { width: '90%', height: '75%' },
    pieSliceTextStyle: { fontSize: 11, fontName: 'Inter', color: '#fff' },
    animation: { startup: true, duration: 700, easing: 'out' },
  };

  readonly chartHistoOptions = {
    legend: { position: 'none' },
    colors: ['#1e40af'],
    backgroundColor: 'transparent',
    chartArea: { width: '85%', height: '70%' },
    hAxis: {
      textStyle: { fontSize: 10, color: '#64748b', fontName: 'Inter' },
      gridlines: { color: '#f1f5f9' },
    },
    vAxis: {
      textStyle: { fontSize: 10, color: '#64748b', fontName: 'Inter' },
      gridlines: { color: '#f1f5f9' },
      minValue: 0,
    },
    bar: { groupWidth: '55%' },
    animation: { startup: true, duration: 700, easing: 'out' },
  };

  // Recalcule tous les KPI + jeux de données des graphiques.
  // Appelé UNIQUEMENT quand dataSource.data change (via applyStatusFilter).
  private computeAnalytics(): void {
    const data = this.dataSource.data || [];
    const total = data.length;

    // Types
    const byType = { achat: 0, requisition: 0 };
    // Statuts
    const byStatus = { valider: 0, rejeter: 0, encours: 0, paye: 0, autres: 0 };
    // Services
    const serviceMap = new Map<string, number>();
    // Histogramme 7 jours
    const buckets = new Map<string, number>();
    const labels: string[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = this.toInputDate(d);
      labels.push(key);
      buckets.set(key, 0);
    }

    data.forEach((d) => {
      const t = (d?.type_demande || '').toString().toUpperCase();
      if (t === 'ACHAT') byType.achat++;
      else if (t === 'REQUISITION') byType.requisition++;

      const etat = this.etat(d);
      if (this.isPaid(d)) byStatus.paye++;
      else if (etat === 'valider') byStatus.valider++;
      else if (etat === 'rejeter') byStatus.rejeter++;
      else if (etat === 'encours') byStatus.encours++;
      else byStatus.autres++;

      const svc = d?.currentService?.libelle || d?.destiner || 'Inconnu';
      serviceMap.set(svc, (serviceMap.get(svc) ?? 0) + 1);

      const dt = new Date(d.created_at);
      if (!isNaN(dt.getTime())) {
        const key = this.toInputDate(new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()));
        if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
      }
    });

    // Top service
    let topSvc: { name: string; count: number } | null = null;
    serviceMap.forEach((count, name) => {
      if (!topSvc || count > topSvc.count) topSvc = { name, count };
    });

    const validationRate = total ? Math.round(((byStatus.valider + byStatus.paye) / total) * 100) : 0;
    const rejectionRate = total ? Math.round((byStatus.rejeter / total) * 100) : 0;

    // ---- Chart data (tableaux prêts pour Google Charts) ----
    const typeRows: (string | number)[][] = [];
    if (byType.achat) typeRows.push(['Achat', byType.achat]);
    if (byType.requisition) typeRows.push(['Requisition', byType.requisition]);
    if (!typeRows.length) typeRows.push(['Aucune donnée', 0]);

    const statusRows: (string | number)[][] = [];
    if (byStatus.valider) statusRows.push(['Validées', byStatus.valider]);
    if (byStatus.paye) statusRows.push(['Payées', byStatus.paye]);
    if (byStatus.encours) statusRows.push(['En cours', byStatus.encours]);
    if (byStatus.rejeter) statusRows.push(['Rejetées', byStatus.rejeter]);
    if (byStatus.autres) statusRows.push(['Autres', byStatus.autres]);
    if (!statusRows.length) statusRows.push(['Aucune donnée', 0]);

    const histoRows: (string | number)[][] = labels.map((k) => [k.slice(5), buckets.get(k) ?? 0]);

    // ---- Insight IA (heuristique simple) ----
    let insight: string;
    if (!total) {
      insight = 'Aucune donnée à analyser sur ce tab. Créez ou filtrez des demandes pour obtenir une analyse.';
    } else {
      const parts: string[] = [`${total} demande(s) analysée(s).`];
      if (validationRate >= 70) parts.push(`Taux de validation élevé (${validationRate}%) : processus fluide.`);
      else if (validationRate >= 40) parts.push(`Taux de validation moyen (${validationRate}%) : quelques blocages à surveiller.`);
      else parts.push(`Taux de validation faible (${validationRate}%) : nécessite attention.`);
      if (rejectionRate >= 20) parts.push(`Alerte : ${rejectionRate}% de rejets.`);
      if (byStatus.encours >= total * 0.5) parts.push('Plus de la moitié des demandes sont en cours.');
      if (topSvc && (topSvc as any).count) parts.push(`Service le plus sollicité : ${(topSvc as any).name} (${(topSvc as any).count}).`);
      insight = parts.join(' ');
    }

    // ---- Affectation atomique ----
    this.analyticsTotal = total;
    this.analyticsByType = byType;
    this.analyticsByStatus = byStatus;
    this.analyticsValidationRate = validationRate;
    this.analyticsRejectionRate = rejectionRate;
    this.analyticsTopService = topSvc;
    this.analyticsAiInsight = insight;
    this.chartTypeData = typeRows;
    this.chartStatusData = statusRows;
    this.chartHistoData = histoRows;
  }

  // ============ EXPORT PDF / EXCEL ============

  private getExportTitle(): string {
    switch (this.selectedTabIndex) {
      case 0: return 'Mes demandes';
      case 1: return 'Boîte de réception';
      case 2: return 'Historique';
      default: return 'Demandes';
    }
  }

  private getExportPeriodLabel(): string {
    if (this.selectedTabIndex === 0 && (this.mesDemandesDateDebut || this.mesDemandesDateFin)) {
      return `Période : ${this.mesDemandesDateDebut || '—'} au ${this.mesDemandesDateFin || '—'}`;
    }
    if (this.selectedTabIndex === 2 && (this.historiqueDateDebut || this.historiqueDateFin)) {
      return `Période : ${this.historiqueDateDebut || '—'} au ${this.historiqueDateFin || '—'}`;
    }
    return '';
  }

  // S'assure que chaque demande possède ses "details" (charge via API si manquant)
  private ensureDetailsLoaded(rows: any[]): Observable<any[]> {
    const calls = rows.map((row) => {
      if (Array.isArray(row.details) && row.details.length > 0) {
        return of(row);
      }
      return this.service.getInURL('portail', 'init-demandes', row.id, true).pipe(
        map((res: any) => ({ ...row, details: res?.data?.details || [] })),
        catchError(() => of({ ...row, details: [] })),
      );
    });
    return calls.length ? forkJoin(calls) : of([]);
  }

  private currentTabRows(): any[] {
    // On exporte tout le dataset filtré (statut + filtre texte + périodes déjà appliquées)
    const data = this.dataSource.filteredData?.length
      ? this.dataSource.filteredData
      : this.dataSource.data;
    return data || [];
  }

  private groupByType(rows: any[]): { [type: string]: any[] } {
    return rows.reduce((acc: { [k: string]: any[] }, row: any) => {
      const type = (row?.type_demande || 'AUTRE').toString().toUpperCase();
      (acc[type] = acc[type] || []).push(row);
      return acc;
    }, {});
  }

  private itemQty(item: any): number {
    return Number(item?.nombre ?? item?.quantite ?? 0) || 0;
  }

  private itemUnit(item: any): string {
    return (item?.unite || item?.unit || '').toString();
  }

  private itemPrice(item: any): number {
    return Number(item?.unit_price ?? item?.prix_unitaire ?? item?.montant ?? 0) || 0;
  }

  private itemTotal(item: any): number {
    return this.itemQty(item) * this.itemPrice(item);
  }

  private fmtMoney(n: number): string {
    if (!isFinite(n)) return '0';
    // On formate manuellement avec un espace ASCII ( ) comme séparateur
    // de milliers : les fonts PDF (helvetica) ne connaissent pas le NNBSP
    // ( ) que renvoie Intl.NumberFormat('fr-FR'), ce qui le fait rendre
    // en "/" dans le PDF.
    const rounded = Math.round(n);
    const sign = rounded < 0 ? '-' : '';
    const abs = Math.abs(rounded).toString();
    return sign + abs.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  exportCurrentTab(format: 'pdf' | 'excel'): void {
    if (this.exporting) return;
    const rows = this.currentTabRows();
    if (!rows.length) {
      this.toastr.info('Aucune demande à exporter', 'Information');
      return;
    }
    this.exporting = true;
    this.toastr.info('Préparation du fichier en cours...', 'Export');

    this.ensureDetailsLoaded(rows).subscribe({
      next: (loaded) => {
        try {
          if (format === 'pdf') {
            this.buildPDF(loaded);
          } else {
            this.buildExcel(loaded);
          }
          this.toastr.success('Export généré avec succès', 'Succès');
        } catch (e) {
          this.toastr.error("Erreur lors de la génération de l'export", 'Erreur');
        } finally {
          this.exporting = false;
        }
      },
      error: () => {
        this.exporting = false;
        this.toastr.error('Impossible de charger les détails', 'Erreur');
      },
    });
  }

  private buildPDF(rows: any[]): void {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 12;

    const title = this.getExportTitle();
    const periodLabel = this.getExportPeriodLabel();
    const generatedAt = new Date().toLocaleString('fr-FR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });

    // ---- Header (bandeau bleu) ----
    doc.setFillColor(30, 58, 95);
    doc.rect(0, 0, pageWidth, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('GROUPE BETELCOM', marginX, 11);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Portail de validation — Demandes', marginX, 17);
    doc.setFontSize(9);
    doc.text(`Généré le ${generatedAt}`, pageWidth - marginX, 11, { align: 'right' });
    doc.text(`Utilisateur : ${this.currentUser?.name || '—'}`, pageWidth - marginX, 17, { align: 'right' });

    // ---- Sous-titre ----
    let y = 34;
    doc.setTextColor(30, 58, 95);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(title, marginX, y);
    y += 6;

    doc.setTextColor(90, 90, 90);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const summary = `${rows.length} demande(s) exportée(s)`;
    doc.text(periodLabel ? `${periodLabel}  •  ${summary}` : summary, marginX, y);
    y += 6;

    // Trait séparateur
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4;

    // ---- Regroupement par type ----
    const grouped = this.groupByType(rows);
    const types = Object.keys(grouped).sort();

    const typeColors: { [k: string]: [number, number, number] } = {
      ACHAT: [37, 99, 235],       // bleu
      REQUISITION: [239, 68, 68], // rouge
      AUTRE: [107, 114, 128],     // gris
    };

    const ensureSpace = (needed: number) => {
      if (y + needed > pageHeight - 15) {
        doc.addPage();
        y = 15;
      }
    };

    types.forEach((type) => {
      const list = grouped[type];
      const color = typeColors[type] || typeColors['AUTRE'];

      ensureSpace(14);
      // Bandeau de section (type)
      doc.setFillColor(color[0], color[1], color[2]);
      doc.rect(marginX, y, pageWidth - marginX * 2, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(`${type}  (${list.length})`, marginX + 3, y + 5.5);
      y += 12;

      // Pour chaque demande de ce type
      list.forEach((d, idx) => {
        ensureSpace(30);

        // Encart infos demande
        doc.setDrawColor(color[0], color[1], color[2]);
        doc.setLineWidth(0.4);
        doc.setFillColor(248, 250, 252);
        const boxStart = y;
        // Titre demande
        doc.setTextColor(30, 41, 59);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(`#${idx + 1} · ${d.reference || 'Sans référence'}`, marginX + 3, y + 5);

        // Statut à droite
        const statut = this.getStatutLabel(d) || '—';
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(color[0], color[1], color[2]);
        doc.text(statut, pageWidth - marginX - 3, y + 5, { align: 'right' });

        // Description + méta
        doc.setTextColor(60, 60, 60);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        const desc = (d.description || '—').toString();
        const descLines = doc.splitTextToSize(desc, pageWidth - marginX * 2 - 6);
        doc.text(descLines, marginX + 3, y + 10);
        const descHeight = descLines.length * 4;

        const metaY = y + 10 + descHeight + 2;
        doc.setTextColor(90, 90, 90);
        doc.setFontSize(8);
        const service = this.getServiceName(d) === '-' ? '—' : this.getServiceName(d);
        const createdBy = d?.createdBy?.name || d?.created_by?.name || '—';
        const createdAt = this.formatDate(d.created_at);
        doc.text(`Créée par : ${createdBy}   •   Le : ${createdAt}   •   Service : ${service}   •   État : ${d.etat || '—'}`,
          marginX + 3, metaY);

        // Rectangle englobant
        const infoBoxHeight = (metaY - y) + 3;
        doc.setDrawColor(color[0], color[1], color[2]);
        doc.roundedRect(marginX, boxStart, pageWidth - marginX * 2, infoBoxHeight, 1.5, 1.5, 'S');

        y = boxStart + infoBoxHeight + 2;

        // Tableau des articles
        const details: any[] = Array.isArray(d.details) ? d.details : [];

        // Détection automatique : afficher prix/total si au moins un article a un prix > 0
        const hasPrices = details.some((it) => this.itemPrice(it) > 0);

        const head: string[][] = hasPrices
          ? [['#', 'Désignation', 'Qté', 'Unité', 'P.U.', 'Total']]
          : [['#', 'Désignation', 'Qté', 'Unité']];

        const body: any[][] = details.length
          ? details.map((it, i) => {
              const q = this.itemQty(it);
              const p = this.itemPrice(it);
              const base = [
                String(i + 1),
                (it.designation || '—').toString(),
                String(q || '—'),
                this.itemUnit(it) || '—',
              ];
              return hasPrices
                ? [...base, p > 0 ? this.fmtMoney(p) : '—', p > 0 ? this.fmtMoney(q * p) : '—']
                : base;
            })
          : [[{
              content: 'Aucun article',
              colSpan: hasPrices ? 6 : 4,
              styles: { halign: 'center', textColor: [150, 150, 150], fontStyle: 'italic' },
            }] as any];

        const total = hasPrices
          ? details.reduce((s, it) => s + this.itemTotal(it), 0)
          : 0;

        ensureSpace(20);
        autoTable(doc, {
          startY: y,
          head,
          body,
          theme: 'grid',
          styles: {
            fontSize: 8,
            cellPadding: 2,
            lineColor: [230, 230, 230],
            lineWidth: 0.2,
            textColor: [40, 40, 40],
            valign: 'middle',
          },
          headStyles: {
            fillColor: [color[0], color[1], color[2]],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center',
          },
          columnStyles: hasPrices
            ? {
                0: { cellWidth: 10, halign: 'center' },
                2: { cellWidth: 15, halign: 'center' },
                3: { cellWidth: 20, halign: 'center' },
                4: { cellWidth: 25, halign: 'right' },
                5: { cellWidth: 30, halign: 'right' },
              }
            : {
                0: { cellWidth: 10, halign: 'center' },
                2: { cellWidth: 20, halign: 'center' },
                3: { cellWidth: 30, halign: 'center' },
              },
          margin: { left: marginX, right: marginX },
          foot: hasPrices && details.length && total > 0
            ? [[
                { content: 'TOTAL', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [30, 58, 95] } },
                { content: this.fmtMoney(total), styles: { halign: 'right', fontStyle: 'bold', fillColor: [241, 245, 249], textColor: [30, 58, 95] } },
              ] as any]
            : undefined,
        });

        y = (doc as any).lastAutoTable.finalY + 4;

        // ---- Séparateur de fin de fiche : ---- N° ---- ----
        ensureSpace(8);
        this.drawFicheSeparator(doc, y, marginX, pageWidth, idx + 1, color);
        y += 6;
      });

      y += 2;
    });

    // ---- Footer sur chaque page ----
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.2);
      doc.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 130);
      doc.text('GROUPE BETELCOM — Portail de validation', marginX, pageHeight - 5);
      doc.text(`Page ${i} / ${totalPages}`, pageWidth - marginX, pageHeight - 5, { align: 'right' });
    }

    const fname = `demandes_${title.replace(/\s+/g, '_').toLowerCase()}_${this.dateStamp()}.pdf`;
    doc.save(fname);
  }

  // Dessine un séparateur de fin de fiche : "───────────── N° X ─────────────"
  private drawFicheSeparator(
    doc: jsPDF,
    y: number,
    marginX: number,
    pageWidth: number,
    ficheNo: number,
    color: [number, number, number],
  ): void {
    const label = `— Fiche N° ${ficheNo} —`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(color[0], color[1], color[2]);
    const labelWidth = doc.getTextWidth(label);
    const gap = 3;
    const totalWidth = pageWidth - marginX * 2;
    const dashSide = (totalWidth - labelWidth - gap * 2) / 2;

    doc.setDrawColor(color[0], color[1], color[2]);
    doc.setLineWidth(0.3);
    doc.setLineDashPattern([1.2, 1.2], 0);
    // trait gauche
    doc.line(marginX, y, marginX + dashSide, y);
    // trait droit
    doc.line(pageWidth - marginX - dashSide, y, pageWidth - marginX, y);
    doc.setLineDashPattern([], 0);

    doc.text(label, pageWidth / 2, y + 1.5, { align: 'center' });
  }

  private buildExcel(rows: any[]): void {
    const wb = XLSX.utils.book_new();
    const title = this.getExportTitle();
    const grouped = this.groupByType(rows);
    const types = Object.keys(grouped).sort();

    // Feuille "Résumé"
    const resumeRows: any[] = [
      ['Rapport', title],
      ['Généré le', new Date().toLocaleString('fr-FR')],
      ['Utilisateur', this.currentUser?.name || '—'],
      ['Période', this.getExportPeriodLabel() || 'Toutes'],
      [],
      ['Type', 'Nombre de demandes', 'Total (GNF)'],
    ];
    types.forEach((t) => {
      const list = grouped[t];
      const total = list.reduce((s, d) => {
        return s + (Array.isArray(d.details) ? d.details.reduce((ss: number, it: any) => ss + this.itemTotal(it), 0) : 0);
      }, 0);
      resumeRows.push([t, list.length, total]);
    });
    const wsResume = XLSX.utils.aoa_to_sheet(resumeRows);
    wsResume['!cols'] = [{ wch: 22 }, { wch: 22 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, wsResume, 'Résumé');

    // Une feuille par type
    types.forEach((type) => {
      const list = grouped[type];
      // Prix inclus si au moins une demande du type a un article avec prix > 0
      const withPrices = list.some((d) => {
        const details: any[] = Array.isArray(d.details) ? d.details : [];
        return details.some((it) => this.itemPrice(it) > 0);
      });
      const header = withPrices
        ? ['Ref. demande', 'Description', 'Créée par', 'Créée le', 'Service', 'État', 'Statut',
           '# Article', 'Désignation', 'Quantité', 'Unité', 'Prix unitaire', 'Total ligne']
        : ['Ref. demande', 'Description', 'Créée par', 'Créée le', 'Service', 'État', 'Statut',
           '# Article', 'Désignation', 'Quantité', 'Unité'];

      const aoa: any[] = [header];

      list.forEach((d, idx) => {
        const service = this.getServiceName(d) === '-' ? '' : this.getServiceName(d);
        const createdBy = d?.createdBy?.name || d?.created_by?.name || '';
        const statut = this.getStatutLabel(d) || '';
        const details: any[] = Array.isArray(d.details) ? d.details : [];

        if (details.length === 0) {
          aoa.push([
            d.reference || '', d.description || '', createdBy,
            this.formatDate(d.created_at), service, d.etat || '', statut,
            '', '(aucun article)', '', '',
            ...(withPrices ? ['', ''] : []),
          ]);
        } else {
          details.forEach((it, i) => {
            const q = this.itemQty(it);
            const p = this.itemPrice(it);
            const line: any[] = [
              i === 0 ? (d.reference || '') : '',
              i === 0 ? (d.description || '') : '',
              i === 0 ? createdBy : '',
              i === 0 ? this.formatDate(d.created_at) : '',
              i === 0 ? service : '',
              i === 0 ? (d.etat || '') : '',
              i === 0 ? statut : '',
              i + 1,
              it.designation || '',
              q,
              this.itemUnit(it) || '',
            ];
            if (withPrices) line.push(p > 0 ? p : '', p > 0 ? q * p : '');
            aoa.push(line);
          });

          // Ligne total si prix
          const totalDemande = details.reduce((s, it) => s + this.itemTotal(it), 0);
          if (withPrices && totalDemande > 0) {
            const totalRow: any[] = ['', '', '', '', '', '', '', '', 'TOTAL', '', ''];
            totalRow.push('', totalDemande);
            aoa.push(totalRow);
          }
        }
        // Séparateur de fin de fiche
        const sep: any[] = new Array(header.length).fill('');
        sep[Math.floor(header.length / 2)] = `— Fiche N° ${idx + 1} —`;
        aoa.push(sep);
        aoa.push([]);
      });

      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = withPrices
        ? [{ wch: 18 }, { wch: 30 }, { wch: 20 }, { wch: 16 }, { wch: 20 }, { wch: 12 }, { wch: 18 },
           { wch: 8 }, { wch: 28 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 14 }]
        : [{ wch: 18 }, { wch: 30 }, { wch: 20 }, { wch: 16 }, { wch: 20 }, { wch: 12 }, { wch: 18 },
           { wch: 8 }, { wch: 28 }, { wch: 10 }, { wch: 10 }];
      XLSX.utils.book_append_sheet(wb, ws, type.substring(0, 30));
    });

    const fname = `demandes_${title.replace(/\s+/g, '_').toLowerCase()}_${this.dateStamp()}.xlsx`;
    XLSX.writeFile(wb, fname);
  }

  private dateStamp(): string {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  }

  // Formater une date (gere le format dd-MM-yyyy HH:mm:ss)
  formatDate(dateStr: string): string {
    if (!dateStr) return 'N/A';

    // Si c'est deja au format ISO ou Date valide
    let date = new Date(dateStr);
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }

    // Parser le format dd-MM-yyyy HH:mm:ss
    const match = dateStr.match(/^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2}):?(\d{2})?$/);
    if (match) {
      const [, day, month, year, hour, minute] = match;
      date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      }
    }

    return dateStr;
  }
}
