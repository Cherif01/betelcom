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
import { Subject, interval, of } from 'rxjs';
import { takeUntil, switchMap } from 'rxjs/operators';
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
  imports: [SHARED_IMPORTS],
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
    // Vider le cache local pour forcer un nouvel appel avec les nouveaux params
    this.tabs.mesDemandes.data = [];
    this.tabs.mesDemandes.lastUpdate = null;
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
    // Reset cache de l'onglet pour forcer un nouvel appel avec les nouveaux params
    this.tabs.historique.data = [];
    this.tabs.historique.lastUpdate = null;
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

    // Reset tous les compteurs
    this.statusFilters.forEach(f => f.count = 0);

    data.forEach((d: any) => {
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

  // Appliquer le filtre de statut selon l'onglet actif
  applyStatusFilter(data: any[]): void {
    if (this.selectedStatusFilter === 'all') {
      this.dataSource.data = data;
      return;
    }

    const isHistorique = this.selectedTabIndex === 2;

    const filtered = data.filter((d: any) => {
      const etat = this.etat(d);
      const status = this.status(d);
      const paid = this.isPaid(d);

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
