import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AppSettingsService } from '../../../../shared/services/settings/app-settings.service';
import { ExportService } from '../../../../shared/services/export/export.service';
import { ToastrService } from 'ngx-toastr';
import { MatDialog } from '@angular/material/dialog';
import { FormControl, FormGroup } from '@angular/forms';
import printJS from 'print-js';
import { UploadDocumentComponent } from '../../../_dialogs/upload-document/upload-document.component';
import { PrintOptionsComponent } from '../../../_dialogs/print-options/print-options.component';

declare var google: any;

@Component({
  selector: 'app-detail-employer',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './detail-employer.component.html',
  styleUrl: './detail-employer.component.scss',
})
export class DetailEmployerComponent implements OnInit {
  employeeId!: number;
  employee: any = null;
  loading = true;
  avatarSvg: string = '';

  // Data sources pour chaque onglet
  pointagesDataSource = new MatTableDataSource<any>([]);
  congesDataSource = new MatTableDataSource<any>([]);
  sanctionsDataSource = new MatTableDataSource<any>([]);
  commissionsDataSource = new MatTableDataSource<any>([]);
  contratsDataSource = new MatTableDataSource<any>([]);
  paiesDataSource = new MatTableDataSource<any>([]);
  formationsDataSource = new MatTableDataSource<any>([]);
  missionsDataSource = new MatTableDataSource<any>([]);
  documentsDataSource = new MatTableDataSource<any>([]);

  // Date pour la fiche imprimable
  today = new Date();

  // Rapport statistique des pointages
  pointagesReport = {
    totalJours: 0,
    joursPresent: 0,
    joursAbsent: 0,
    joursRetard: 0,
    joursSansPause: 0,
    joursPauseIncomplete: 0,
    joursDepartAnticipe: 0,
    joursSansSortie: 0,
    joursComplets: 0,
    totalHeuresTravail: 0,
    totalRetardMinutes: 0,
    totalPauseMinutes: 0,
    tauxPresence: 0,
    tauxPonctualite: 0,
    tauxJourneesCompletes: 0,
    moyenneHeuresJour: 0,
    moyennePauseJour: 0,
    conclusion: '',
    recommandations: [] as string[],
    niveau: 'bon' as 'tres_bon' | 'bon' | 'insuffisant' | 'critique',
    periodeDebut: '',
    periodeFin: ''
  };

  // Colonnes pour les tableaux
  pointagesColumns = ['date', 'heure_entree', 'debut_pause', 'fin_pause', 'heure_sortie', 'heure_travail', 'retard', 'statut'];
  congesColumns = ['type', 'date_debut', 'date_fin', 'jours', 'statut', 'commentaire'];
  sanctionsColumns = ['type', 'motif', 'date_debut', 'date_fin', 'statut'];
  commissionsColumns = ['date', 'heure_depart', 'temps_prevu', 'heure_retour', 'motif', 'statut'];
  contratsColumns = ['type', 'date_debut', 'date_fin', 'duree', 'salaire_base', 'lieu', 'renouvellements', 'statut'];
  paiesColumns = ['periode', 'salaire_base', 'primes', 'deductions', 'net', 'paye', 'reste', 'statut'];
  formationsColumns = ['titre', 'date_debut', 'date_fin', 'lieu', 'statut'];
  missionsColumns = ['titre', 'destination', 'date_debut', 'date_fin', 'objectif', 'statut'];
  documentsColumns = ['type', 'title', 'description', 'date_ajout', 'actions'];

  // Paginators
  @ViewChild('pointagesPaginator') pointagesPaginator!: MatPaginator;
  @ViewChild('congesPaginator') congesPaginator!: MatPaginator;
  @ViewChild('sanctionsPaginator') sanctionsPaginator!: MatPaginator;
  @ViewChild('commissionsPaginator') commissionsPaginator!: MatPaginator;
  @ViewChild('contratsPaginator') contratsPaginator!: MatPaginator;
  @ViewChild('paiesPaginator') paiesPaginator!: MatPaginator;
  @ViewChild('formationsPaginator') formationsPaginator!: MatPaginator;
  @ViewChild('missionsPaginator') missionsPaginator!: MatPaginator;
  @ViewChild('documentsPaginator') documentsPaginator!: MatPaginator;

  // Filtrage par date
  dateFilterForm = new FormGroup({
    filterType: new FormControl('month'),
    month: new FormControl(new Date().toISOString().slice(0, 7)),
    dateDebut: new FormControl(''),
    dateFin: new FormControl(''),
  });

  // Statistiques
  stats = {
    totalPointages: 0,
    joursPresent: 0,
    joursAbsent: 0,
    totalConges: 0,
    congesEnCours: 0,
    totalSanctions: 0,
    sanctionsActives: 0,
    totalCommissions: 0,
    totalFormations: 0,
    totalMissions: 0,
    missionsEnCours: 0,
    totalPaies: 0,
    paiesPayees: 0,
    paiesNonPayees: 0,
    totalDocuments: 0,
  };

  // Types de documents avec leurs labels et icônes
  documentTypes: { [key: string]: { label: string; icon: string } } = {
    cv: { label: 'Curriculum Vitae', icon: 'description' },
    lettre_motivation: { label: 'Lettre de Motivation', icon: 'mail' },
    diplome: { label: 'Diplôme', icon: 'school' },
    certificat: { label: 'Certificat', icon: 'verified' },
    piece_identite: { label: "Pièce d'Identité", icon: 'badge' },
    contrat: { label: 'Contrat', icon: 'article' },
    attestation: { label: 'Attestation', icon: 'workspace_premium' },
    autre: { label: 'Autre Document', icon: 'insert_drive_file' },
  };

  // Drag & Drop pour documents
  dragOver = false;
  uploadingFiles = false;
  pendingFiles: File[] = [];
  acceptedFormats = '.pdf,.doc,.docx,.jpg,.jpeg,.png';
  maxFileSize = 5 * 1024 * 1024; // 5MB

  activeTab = 0;
  activeSection: string = 'overview';

  // Filtres par date pour chaque onglet (par défaut: 1er du mois à aujourd'hui)
  filterPointages = { dateDebut: '', dateFin: '' };
  filterConges = { dateDebut: '', dateFin: '' };
  filterSanctions = { dateDebut: '', dateFin: '' };
  filterMissions = { dateDebut: '', dateFin: '' };
  filterCommissions = { dateDebut: '', dateFin: '' };
  filterPaies = { dateDebut: '', dateFin: '' };
  filterContrats = { dateDebut: '', dateFin: '' };
  filterFormations = { dateDebut: '', dateFin: '' };
  filterDocuments = { dateDebut: '', dateFin: '' };

  // État de chargement par onglet
  tabsLoaded: { [key: string]: boolean } = {
    pointages: false,
    conges: false,
    sanctions: false,
    missions: false,
    commissions: false,
    paies: false,
    contrats: false,
    formations: false,
    documents: false
  };

  // Loading state par onglet
  tabsLoading: { [key: string]: boolean } = {
    pointages: false,
    conges: false,
    sanctions: false,
    missions: false,
    commissions: false,
    paies: false,
    contrats: false,
    formations: false,
    documents: false
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: PublicServiceService,
    private exportService: ExportService,
    private toastr: ToastrService,
    private dialog: MatDialog,
    private appSettings: AppSettingsService
  ) {}

  ngOnInit(): void {
    // Initialiser les dates par défaut: 1er du mois en cours à aujourd'hui
    this.initDefaultDates();

    this.route.params.subscribe((params) => {
      this.employeeId = +params['id'];
      if (this.employeeId) {
        this.loadAllData();
      }
    });

    // Google Charts
    if (typeof google !== 'undefined') {
      google.charts.load('current', { packages: ['corechart'] });
    }
  }

  // Initialiser les dates par défaut: 1er du mois à aujourd'hui
  initDefaultDates(): void {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const formatDate = (date: Date): string => {
      return date.toISOString().slice(0, 10);
    };

    const dateDebut = formatDate(firstDayOfMonth);
    const dateFin = formatDate(today);

    // Appliquer les dates par défaut à tous les filtres
    this.filterPointages = { dateDebut, dateFin };
    this.filterConges = { dateDebut, dateFin };
    this.filterSanctions = { dateDebut, dateFin };
    this.filterMissions = { dateDebut, dateFin };
    this.filterCommissions = { dateDebut, dateFin };
    this.filterPaies = { dateDebut, dateFin };
    this.filterContrats = { dateDebut, dateFin };
    this.filterFormations = { dateDebut, dateFin };
    this.filterDocuments = { dateDebut, dateFin };
  }

  ngAfterViewInit(): void {
    // Configurer les paginators après initialisation
    setTimeout(() => {
      this.pointagesDataSource.paginator = this.pointagesPaginator;
      this.congesDataSource.paginator = this.congesPaginator;
      this.sanctionsDataSource.paginator = this.sanctionsPaginator;
      this.commissionsDataSource.paginator = this.commissionsPaginator;
      this.contratsDataSource.paginator = this.contratsPaginator;
      this.paiesDataSource.paginator = this.paiesPaginator;
      this.formationsDataSource.paginator = this.formationsPaginator;
      this.missionsDataSource.paginator = this.missionsPaginator;
      this.documentsDataSource.paginator = this.documentsPaginator;
    }, 500);
  }

  loadAllData(): void {
    this.loading = true;
    this.loadEmployee();
  }

  loadEmployee(): void {
    this.service.getInURL('rh', 'employees', this.employeeId).subscribe({
      next: (res: any) => {
        this.employee = res.data;
        this.avatarSvg = this.generateAvatarSvg(this.employee?.prenom, this.employee?.nom);
        this.loading = false;

        // Charger uniquement les données de l'onglet actif (lazy loading)
        if (this.employee?.code_employee) {
          this.onTabChange(this.activeTab);
        }

        setTimeout(() => {
          if (typeof google !== 'undefined') {
            google.charts.setOnLoadCallback(() => this.drawCharts());
          }
        }, 500);
      },
      error: (err) => {
        console.error('Erreur chargement employé', err);
        this.loading = false;
        this.toastr.error('Employé non trouvé');
        this.router.navigate(['/sgrh/hr-employees']);
      },
    });
  }

  // Lazy loading: charger les données uniquement lorsque l'onglet est sélectionné
  onTabChange(index: number): void {
    this.activeTab = index;

    if (!this.employee?.code_employee) return;

    switch (index) {
      case 0: // Pointages
        if (!this.tabsLoaded['pointages']) {
          this.loadPointages(this.filterPointages.dateDebut, this.filterPointages.dateFin);
        }
        break;
      case 1: // Congés
        if (!this.tabsLoaded['conges']) {
          this.loadConges(this.filterConges.dateDebut, this.filterConges.dateFin);
        }
        break;
      case 2: // Sanctions
        if (!this.tabsLoaded['sanctions']) {
          this.loadSanctions(this.filterSanctions.dateDebut, this.filterSanctions.dateFin);
        }
        break;
      case 3: // Missions
        if (!this.tabsLoaded['missions']) {
          this.loadMissions(this.filterMissions.dateDebut, this.filterMissions.dateFin);
        }
        break;
      case 4: // Commissions
        if (!this.tabsLoaded['commissions']) {
          this.loadCommissions(this.filterCommissions.dateDebut, this.filterCommissions.dateFin);
        }
        break;
      case 5: // Salaires
        if (!this.tabsLoaded['paies']) {
          this.loadPaies(this.filterPaies.dateDebut, this.filterPaies.dateFin);
        }
        break;
      case 6: // Contrats
        if (!this.tabsLoaded['contrats']) {
          this.loadContrats(this.filterContrats.dateDebut, this.filterContrats.dateFin);
        }
        break;
      case 7: // Formations
        if (!this.tabsLoaded['formations']) {
          this.loadFormations(this.filterFormations.dateDebut, this.filterFormations.dateFin);
        }
        break;
      case 8: // Documents
        if (!this.tabsLoaded['documents']) {
          this.loadDocuments(this.filterDocuments.dateDebut, this.filterDocuments.dateFin);
        }
        break;
    }
  }

  loadPointages(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['pointages'] = true;
    this.service.getWithParams('rh', 'pointages', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.pointagesDataSource.data = data;
        this.stats.totalPointages = data.length;
        this.stats.joursPresent = data.filter((p: any) => p.heure_entree).length;
        this.stats.joursAbsent = data.filter((p: any) => !p.heure_entree).length;
        this.tabsLoaded['pointages'] = true;
        this.tabsLoading['pointages'] = false;

        // Calculer les statistiques détaillées
        this.calculatePointagesStats();

        setTimeout(() => {
          if (this.pointagesPaginator) {
            this.pointagesDataSource.paginator = this.pointagesPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur pointages', err);
        this.tabsLoading['pointages'] = false;
      },
    });
  }

  applyPointagesFilter(): void {
    if (this.employee?.code_employee) {
      this.loadPointages(this.filterPointages.dateDebut, this.filterPointages.dateFin);
    }
  }

  resetPointagesFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadPointages(this.filterPointages.dateDebut, this.filterPointages.dateFin);
    }
  }

  loadConges(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['conges'] = true;
    this.service.getWithParams('rh', 'holidays', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.congesDataSource.data = data;
        this.stats.totalConges = data.length;
        this.stats.congesEnCours = data.filter((c: any) => c.status_holiday === 'valider').length;
        this.tabsLoaded['conges'] = true;
        this.tabsLoading['conges'] = false;
        setTimeout(() => {
          if (this.congesPaginator) {
            this.congesDataSource.paginator = this.congesPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur congés', err);
        this.tabsLoading['conges'] = false;
      },
    });
  }

  applyCongesFilter(): void {
    if (this.employee?.code_employee) {
      this.loadConges(this.filterConges.dateDebut, this.filterConges.dateFin);
    }
  }

  resetCongesFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadConges(this.filterConges.dateDebut, this.filterConges.dateFin);
    }
  }

  loadSanctions(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['sanctions'] = true;
    this.service.getWithParams('rh', 'sanctions', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.sanctionsDataSource.data = data;
        this.stats.totalSanctions = data.length;
        this.stats.sanctionsActives = data.filter((s: any) => s.status_sanction === 1).length;
        this.tabsLoaded['sanctions'] = true;
        this.tabsLoading['sanctions'] = false;
        setTimeout(() => {
          if (this.sanctionsPaginator) {
            this.sanctionsDataSource.paginator = this.sanctionsPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur sanctions', err);
        this.tabsLoading['sanctions'] = false;
      },
    });
  }

  applySanctionsFilter(): void {
    if (this.employee?.code_employee) {
      this.loadSanctions(this.filterSanctions.dateDebut, this.filterSanctions.dateFin);
    }
  }

  resetSanctionsFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadSanctions(this.filterSanctions.dateDebut, this.filterSanctions.dateFin);
    }
  }

  loadCommissions(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['commissions'] = true;
    this.service.getWithParams('rh', 'commissions', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.commissionsDataSource.data = data;
        this.stats.totalCommissions = data.length;
        this.tabsLoaded['commissions'] = true;
        this.tabsLoading['commissions'] = false;
        setTimeout(() => {
          if (this.commissionsPaginator) {
            this.commissionsDataSource.paginator = this.commissionsPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur commissions', err);
        this.tabsLoading['commissions'] = false;
      },
    });
  }

  applyCommissionsFilter(): void {
    if (this.employee?.code_employee) {
      this.loadCommissions(this.filterCommissions.dateDebut, this.filterCommissions.dateFin);
    }
  }

  resetCommissionsFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadCommissions(this.filterCommissions.dateDebut, this.filterCommissions.dateFin);
    }
  }

  loadContrats(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['contrats'] = true;
    this.service.getWithParams('rh', 'employees-contrats', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.contratsDataSource.data = data;
        this.tabsLoaded['contrats'] = true;
        this.tabsLoading['contrats'] = false;
        setTimeout(() => {
          if (this.contratsPaginator) {
            this.contratsDataSource.paginator = this.contratsPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur contrats', err);
        this.tabsLoading['contrats'] = false;
      },
    });
  }

  applyContratsFilter(): void {
    if (this.employee?.code_employee) {
      this.loadContrats(this.filterContrats.dateDebut, this.filterContrats.dateFin);
    }
  }

  resetContratsFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadContrats(this.filterContrats.dateDebut, this.filterContrats.dateFin);
    }
  }

  loadPaies(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['paies'] = true;
    this.service.getWithParams('rh', 'pay-slips', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.paiesDataSource.data = data;
        this.stats.totalPaies = data.length;
        this.stats.paiesPayees = data.filter((p: any) => p.status_slip === 2).length;
        this.stats.paiesNonPayees = data.filter((p: any) => p.status_slip === 0 || p.status_slip === 1).length;
        this.tabsLoaded['paies'] = true;
        this.tabsLoading['paies'] = false;
        setTimeout(() => {
          if (this.paiesPaginator) {
            this.paiesDataSource.paginator = this.paiesPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur paies', err);
        this.tabsLoading['paies'] = false;
      },
    });
  }

  applyPaiesFilter(): void {
    if (this.employee?.code_employee) {
      this.loadPaies(this.filterPaies.dateDebut, this.filterPaies.dateFin);
    }
  }

  resetPaiesFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadPaies(this.filterPaies.dateDebut, this.filterPaies.dateFin);
    }
  }

  loadMissions(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['missions'] = true;
    this.service.getWithParams('rh', 'missions', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.missionsDataSource.data = data;
        this.stats.totalMissions = data.length;
        this.stats.missionsEnCours = data.filter((m: any) => m.statut === 'en cours' || m.status === 'en cours').length;
        this.tabsLoaded['missions'] = true;
        this.tabsLoading['missions'] = false;
        setTimeout(() => {
          if (this.missionsPaginator) {
            this.missionsDataSource.paginator = this.missionsPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur missions', err);
        this.tabsLoading['missions'] = false;
      },
    });
  }

  applyMissionsFilter(): void {
    if (this.employee?.code_employee) {
      this.loadMissions(this.filterMissions.dateDebut, this.filterMissions.dateFin);
    }
  }

  resetMissionsFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadMissions(this.filterMissions.dateDebut, this.filterMissions.dateFin);
    }
  }

  loadFormations(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['formations'] = true;
    this.service.getWithParams('rh', 'formations', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.formationsDataSource.data = data;
        this.stats.totalFormations = data.length;
        this.tabsLoaded['formations'] = true;
        this.tabsLoading['formations'] = false;
        setTimeout(() => {
          if (this.formationsPaginator) {
            this.formationsDataSource.paginator = this.formationsPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur formations', err);
        this.tabsLoading['formations'] = false;
      },
    });
  }

  applyFormationsFilter(): void {
    if (this.employee?.code_employee) {
      this.loadFormations(this.filterFormations.dateDebut, this.filterFormations.dateFin);
    }
  }

  resetFormationsFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadFormations(this.filterFormations.dateDebut, this.filterFormations.dateFin);
    }
  }

  loadDocuments(dateDebut?: string, dateFin?: string): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (dateDebut) params.date_debut = dateDebut;
    if (dateFin) params.date_fin = dateFin;

    this.tabsLoading['documents'] = true;
    this.service.getWithParams('rh', 'employees-archives', params).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.documentsDataSource.data = data;
        this.stats.totalDocuments = data.length;
        this.tabsLoaded['documents'] = true;
        this.tabsLoading['documents'] = false;
        setTimeout(() => {
          if (this.documentsPaginator) {
            this.documentsPaginator.pageIndex = 0;
            this.documentsDataSource.paginator = this.documentsPaginator;
          }
        });
      },
      error: (err) => {
        console.error('Erreur documents', err);
        this.tabsLoading['documents'] = false;
      },
    });
  }

  applyDocumentsFilter(): void {
    if (this.employee?.code_employee) {
      this.loadDocuments(this.filterDocuments.dateDebut, this.filterDocuments.dateFin);
    }
  }

  resetDocumentsFilter(): void {
    this.initDefaultDates();
    if (this.employee?.code_employee) {
      this.loadDocuments(this.filterDocuments.dateDebut, this.filterDocuments.dateFin);
    }
  }

  // Gestion des documents
  openUploadDocumentDialog(): void {
    const dialogRef = this.dialog.open(UploadDocumentComponent, {
      width: '900px',
      maxWidth: '95vw',
      data: {
        employeeId: this.employeeId,
        employeeName: `${this.employee?.prenom} ${this.employee?.nom}`,
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        // Le dialog a déjà envoyé le fichier - recharger la liste des documents
        this.loadDocuments(this.filterDocuments.dateDebut, this.filterDocuments.dateFin);
      }
    });
  }

  viewDocument(doc: any): void {
    if (doc.file_path) {
      window.open(doc.file_path, '_blank');
    } else {
      this.toastr.warning('Document non disponible');
    }
  }

  downloadDocument(doc: any): void {
    if (doc.file_path) {
      const link = document.createElement('a');
      link.href = doc.file_path;
      link.download = doc.title || 'document';
      link.target = '_blank';
      link.click();
    } else {
      this.toastr.warning('Document non disponible');
    }
  }

  getFileTypeIcon(fileType: string): string {
    if (!fileType) return 'insert_drive_file';
    if (fileType.includes('pdf')) return 'picture_as_pdf';
    if (fileType.includes('image')) return 'image';
    if (fileType.includes('word') || fileType.includes('doc')) return 'description';
    if (fileType.includes('excel') || fileType.includes('sheet')) return 'table_chart';
    return 'insert_drive_file';
  }

  getDocTypeClass(fileType: string): string {
    if (!fileType) return 'doc-other';
    if (fileType.includes('pdf')) return 'doc-pdf';
    if (fileType.includes('image')) return 'doc-image';
    if (fileType.includes('word') || fileType.includes('doc')) return 'doc-word';
    return 'doc-other';
  }

  deleteDocument(doc: any): void {
    if (confirm(`Êtes-vous sûr de vouloir supprimer le document "${doc.title}" ?`)) {
      this.service.delete('rh', 'employees-archives', doc.id).subscribe({
        next: () => {
          this.toastr.success('Document supprimé avec succès');
          this.loadDocuments();
        },
        error: (err: any) => {
          console.error('Erreur suppression', err);
          this.toastr.error('Erreur lors de la suppression du document');
        },
      });
    }
  }

  // Drag & Drop handlers
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = false;

    if (event.dataTransfer?.files.length) {
      const files = Array.from(event.dataTransfer.files);
      this.processMultipleFiles(files);
    }
  }

  onFilesSelected(event: any): void {
    const files = Array.from(event.target.files) as File[];
    this.processMultipleFiles(files);
  }

  processMultipleFiles(files: File[]): void {
    const validFiles: File[] = [];

    for (const file of files) {
      // Vérifier la taille
      if (file.size > this.maxFileSize) {
        this.toastr.warning(`${file.name}: Fichier trop volumineux (max 5MB)`);
        continue;
      }

      // Vérifier le format
      const extension = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!this.acceptedFormats.includes(extension)) {
        this.toastr.warning(`${file.name}: Format non accepté`);
        continue;
      }

      validFiles.push(file);
    }

    if (validFiles.length > 0) {
      this.pendingFiles = validFiles;
      // Ouvrir le dialog pour configurer les fichiers
      this.openUploadMultipleDialog();
    }
  }

  openUploadMultipleDialog(): void {
    const dialogRef = this.dialog.open(UploadDocumentComponent, {
      width: '600px',
      data: {
        employeeId: this.employeeId,
        employeeName: `${this.employee?.prenom} ${this.employee?.nom}`,
        files: this.pendingFiles,
        multipleMode: true,
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      this.pendingFiles = [];
      if (result) {
        this.loadDocuments();
      }
    });
  }

  uploadFilesDirectly(files: File[]): void {
    this.uploadingFiles = true;
    let uploadedCount = 0;
    let errorCount = 0;

    files.forEach((file) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', 'Autre');
      formData.append('title', file.name.replace(/\.[^/.]+$/, ''));
      formData.append('employee_id', this.employeeId.toString());

      this.service.create('rh', 'employees-archives', formData).subscribe({
        next: () => {
          uploadedCount++;
          if (uploadedCount + errorCount === files.length) {
            this.uploadingFiles = false;
            if (uploadedCount > 0) {
              this.toastr.success(`${uploadedCount} document(s) uploadé(s) avec succès`);
              this.loadDocuments();
            }
            if (errorCount > 0) {
              this.toastr.error(`${errorCount} fichier(s) n'ont pas pu être uploadés`);
            }
          }
        },
        error: () => {
          errorCount++;
          if (uploadedCount + errorCount === files.length) {
            this.uploadingFiles = false;
            if (uploadedCount > 0) {
              this.toastr.success(`${uploadedCount} document(s) uploadé(s) avec succès`);
              this.loadDocuments();
            }
            if (errorCount > 0) {
              this.toastr.error(`${errorCount} fichier(s) n'ont pas pu être uploadés`);
            }
          }
        },
      });
    });
  }

  getFileIconByName(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return 'picture_as_pdf';
      case 'doc':
      case 'docx':
        return 'description';
      case 'jpg':
      case 'jpeg':
      case 'png':
        return 'image';
      default:
        return 'insert_drive_file';
    }
  }

  removePendingFile(index: number): void {
    this.pendingFiles.splice(index, 1);
  }

  getDocumentTypeLabel(type: string): string {
    return this.documentTypes[type]?.label || type;
  }

  getDocumentTypeIcon(type: string): string {
    return this.documentTypes[type]?.icon || 'insert_drive_file';
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Dialog d'options d'impression
  openPrintOptionsDialog(): void {
    const dialogRef = this.dialog.open(PrintOptionsComponent, {
      width: '950px',
      maxWidth: '95vw',
      panelClass: 'print-options-dialog-panel',
      data: {
        employeeName: `${this.employee?.prenom} ${this.employee?.nom}`,
        employeeCode: this.employee?.code_employee,
        employee: this.employee,
        stats: this.stats,
        sections: {
          pointages: this.pointagesDataSource.data.length,
          conges: this.congesDataSource.data.length,
          sanctions: this.sanctionsDataSource.data.length,
          commissions: this.commissionsDataSource.data.length,
          contrats: this.contratsDataSource.data.length,
          formations: this.formationsDataSource.data.length,
          missions: this.missionsDataSource.data.length,
          paies: this.paiesDataSource.data.length,
          documents: this.documentsDataSource.data.length,
        },
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.printWithOptions(result.sections, result.options);
      }
    });
  }

  printWithOptions(selectedSections: string[], options: any): void {
    const htmlContent = this.generateCustomPrintHTML(selectedSections, options);
    const styles = this.getCustomPrintStyles(options);

    // Utiliser window.open pour une meilleure compatibilité
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error('Impossible d\'ouvrir la fenêtre d\'impression. Vérifiez les popups.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Fiche_${this.employee?.code_employee}</title>
        <style>${styles}</style>
      </head>
      <body>
        ${htmlContent}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
              setTimeout(function() {
                window.close();
              }, 100);
            }, 500);
          };
          window.onafterprint = function() {
            window.close();
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  }

  generateCustomPrintHTML(sections: string[], options: any): string {
    const emp = this.employee;
    const today = new Date().toLocaleDateString('fr-FR');
    const departement = emp?.departements?.map((d: any) => d.departement?.libelle).join(', ') || 'Non affecté';
    const fonction = emp?.fonctions?.map((f: any) => f.fonction?.libelle).join(', ') || 'Non affecté';
    const employeeCode = emp?.code_employee || '000';

    // URL du QR code avec le code employé (utilisation de l'API QR Server)
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(employeeCode)}&bgcolor=ffffff&color=000000`;

    let html = `
      <div class="print-container">
        <div class="print-header">
          <div class="header-left">
            <h1>FICHE DE L'EMPLOYÉ</h1>
            <p class="employee-name">${emp?.prenom || ''} ${emp?.nom || ''}</p>
            <p class="print-date"><strong>Date d'impression:</strong> ${today}</p>
          </div>
          <div class="header-right">
            <div class="qr-container">
              <img src="${qrCodeUrl}" alt="QR Code" class="qr-code" />
            </div>
          </div>
        </div>
    `;

    // Photo de profil si demandée
    if (options.includePhoto && emp?.photo) {
      html += `
        <div class="photo-section">
          <img src="${emp.photo}" alt="Photo" class="employee-photo" />
        </div>
      `;
    }

    // Informations personnelles
    if (sections.includes('infos_personnelles')) {
      html += `
        <div class="section">
          <h3 class="section-title">Informations Personnelles</h3>
          <table class="info-table">
            <tr>
              <td><strong>Nom complet:</strong></td>
              <td>${emp?.prenom} ${emp?.nom}</td>
              <td><strong>Code:</strong></td>
              <td>${emp?.code_employee}</td>
            </tr>
            <tr>
              <td><strong>Genre:</strong></td>
              <td>${emp?.genre || 'N/A'}</td>
              <td><strong>Téléphone:</strong></td>
              <td>${emp?.telephone || 'N/A'}</td>
            </tr>
            <tr>
              <td><strong>Email:</strong></td>
              <td>${emp?.email || 'N/A'}</td>
              <td><strong>Ville:</strong></td>
              <td>${emp?.ville || 'N/A'}</td>
            </tr>
            <tr>
              <td><strong>Date de naissance:</strong></td>
              <td>${this.formatDate(emp?.date_naissance)}</td>
              <td><strong>Nationalité:</strong></td>
              <td>${emp?.nationality || 'N/A'}</td>
            </tr>
          </table>
        </div>
      `;
    }

    // Informations professionnelles
    if (sections.includes('infos_professionnelles')) {
      html += `
        <div class="section">
          <h3 class="section-title">Informations Professionnelles</h3>
          <table class="info-table">
            <tr>
              <td><strong>Département:</strong></td>
              <td>${departement}</td>
              <td><strong>Fonction:</strong></td>
              <td>${fonction}</td>
            </tr>
            <tr>
              <td><strong>Date d'embauche:</strong></td>
              <td>${this.formatDate(emp?.date_embauche)}</td>
              <td><strong>Statut:</strong></td>
              <td>${emp?.etat || 'Non défini'}</td>
            </tr>
            <tr>
              <td><strong>Contrat:</strong></td>
              <td>${emp?.contrat?.type || 'Non défini'}</td>
              <td><strong>Salaire de base:</strong></td>
              <td>${this.formatNumber(emp?.salaire_base)} GNF</td>
            </tr>
          </table>
        </div>
      `;
    }

    // Statistiques
    if (sections.includes('statistiques') && options.includeCharts) {
      html += `
        <div class="section">
          <h3 class="section-title">Statistiques Générales</h3>
          <table class="stats-table">
            <tr>
              <th>Pointages</th>
              <th>Jours présent</th>
              <th>Congés</th>
              <th>Sanctions</th>
              <th>Formations</th>
              <th>Missions</th>
              <th>Documents</th>
            </tr>
            <tr>
              <td>${this.stats.totalPointages}</td>
              <td>${this.stats.joursPresent}</td>
              <td>${this.stats.totalConges}</td>
              <td>${this.stats.sanctionsActives}</td>
              <td>${this.stats.totalFormations}</td>
              <td>${this.stats.totalMissions}</td>
              <td>${this.stats.totalDocuments}</td>
            </tr>
          </table>
        </div>
      `;
    }

    // Sections de données
    if (sections.includes('pointages')) {
      html += `<div class="section"><h3 class="section-title">Historique des Pointages (${this.pointagesDataSource.filteredData.length})</h3>${this.generatePointagesTable()}</div>`;
    }

    if (sections.includes('conges')) {
      html += `<div class="section"><h3 class="section-title">Historique des Congés (${this.congesDataSource.filteredData.length})</h3>${this.generateCongesTable()}</div>`;
    }

    if (sections.includes('sanctions')) {
      html += `<div class="section"><h3 class="section-title">Historique des Sanctions (${this.sanctionsDataSource.filteredData.length})</h3>${this.generateSanctionsTable()}</div>`;
    }

    if (sections.includes('commissions')) {
      html += `<div class="section"><h3 class="section-title">Historique des Commissions (${this.commissionsDataSource.filteredData.length})</h3>${this.generateCommissionsTable()}</div>`;
    }

    if (sections.includes('contrats')) {
      html += `<div class="section"><h3 class="section-title">Historique des Contrats (${this.contratsDataSource.filteredData.length})</h3>${this.generateContratsTable()}</div>`;
    }

    if (sections.includes('formations')) {
      html += `<div class="section"><h3 class="section-title">Historique des Formations (${this.formationsDataSource.filteredData.length})</h3>${this.generateFormationsTable()}</div>`;
    }

    if (sections.includes('missions')) {
      html += `<div class="section"><h3 class="section-title">Historique des Missions (${this.missionsDataSource.filteredData.length})</h3>${this.generateMissionsTable()}</div>`;
    }

    if (sections.includes('paies')) {
      html += `<div class="section"><h3 class="section-title">Historique des Salaires (${this.paiesDataSource.filteredData.length})</h3>${this.generatePaiesTable()}</div>`;
    }

    if (sections.includes('documents')) {
      html += `<div class="section"><h3 class="section-title">Liste des Documents (${this.documentsDataSource.filteredData.length})</h3>${this.generateDocumentsTable()}</div>`;
    }

    html += `
        <div class="print-footer">
          <p>Document généré le ${today} - Système de Gestion des Ressources Humaines (SGRH)</p>
        </div>
      </div>
    `;

    return html;
  }

  generateDocumentsTable(): string {
    const data = this.documentsDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucun document enregistré</p>';

    let rows = data
      .map(
        (d: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${this.getDocumentTypeLabel(d.type)}</td>
        <td>${d.titre || 'Sans titre'}</td>
        <td>${d.description || '—'}</td>
        <td>${this.formatDate(d.created_at)}</td>
        <td>${this.formatFileSize(d.taille || d.size)}</td>
      </tr>
    `
      )
      .join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Type</th>
            <th>Titre</th>
            <th>Description</th>
            <th>Date d'ajout</th>
            <th>Taille</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} documents</p>
      </div>
    `;
  }

  getCustomPrintStyles(options: any): string {
    const fontSize = options.fontSize === 'small' ? '10px' : options.fontSize === 'large' ? '14px' : '12px';

    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'Segoe UI', Arial, sans-serif; font-size: ${fontSize}; color: #1e293b; line-height: 1.4; }
      .print-container { padding: 20px; max-width: 100%; }
      .print-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; border-bottom: 3px solid #1976d2; padding-bottom: 15px; }
      .header-left { flex: 1; }
      .header-left h1 { color: #1976d2; font-size: 24px; margin-bottom: 6px; font-weight: 700; }
      .header-left .employee-name { color: #1e293b; font-size: 16px; font-weight: 600; margin-bottom: 4px; }
      .header-left .print-date { color: #64748b; font-size: 11px; }
      .header-right { display: flex; align-items: center; }
      .qr-container { display: flex; align-items: center; justify-content: center; padding: 8px; background: #ffffff; border-radius: 8px; border: 2px solid #1e293b; }
      .qr-code { width: 100px; height: 100px; display: block; }
      .photo-section { text-align: center; margin-bottom: 20px; }
      .employee-photo { width: 100px; height: 100px; border-radius: 50%; object-fit: cover; border: 3px solid #1976d2; }
      .section { margin-bottom: 25px; page-break-inside: avoid; }
      .section-title { background: linear-gradient(135deg, #1976d2, #1565c0); color: white; padding: 10px 15px; font-size: 14px; margin-bottom: 12px; border-radius: 6px; font-weight: 600; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
      th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; font-size: ${fontSize}; }
      th { background: linear-gradient(135deg, #1976d2, #1565c0); color: white; font-weight: 600; }
      tr:nth-child(even) { background-color: #f8fafc; }
      .info-table td { border: none; padding: 6px 12px; }
      .info-table tr { border-bottom: 1px solid #e2e8f0; }
      .stats-table { text-align: center; }
      .stats-table th { background: #475569; }
      .stats-table td { font-size: 16px; font-weight: bold; color: #1976d2; }
      .badge { display: inline-block; padding: 4px 10px; border-radius: 12px; font-size: 10px; font-weight: 600; }
      .bg-success { background-color: #10b981; color: white; }
      .bg-danger { background-color: #ef4444; color: white; }
      .bg-warning { background-color: #f97316; color: white; }
      .bg-info { background-color: #3b82f6; color: white; }
      .bg-primary { background-color: #1976d2; color: white; }
      .bg-secondary { background-color: #64748b; color: white; }
      .summary { background-color: #f1f5f9; padding: 12px 15px; border-radius: 8px; margin-top: 12px; border-left: 4px solid #1976d2; }
      .summary p { margin: 0; font-size: 11px; color: #334155; }
      .no-data { text-align: center; color: #94a3b8; padding: 25px; font-style: italic; background: #f8fafc; border-radius: 8px; }
      .print-footer { text-align: center; margin-top: 30px; padding-top: 15px; border-top: 2px solid #e2e8f0; color: #64748b; font-size: 10px; }

      /* ========== Styles Pointages Stats ========== */
      .pointages-stats-print { margin-bottom: 25px; }

      .periode-banner { background: linear-gradient(135deg, #1976d2, #1565c0); color: white; padding: 12px 20px; border-radius: 8px; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; }
      .periode-icon { font-size: 18px; }
      .periode-text { font-size: 13px; }
      .periode-text strong { font-weight: 700; }

      .stats-cards-print { display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
      .stat-card-print { flex: 1; min-width: 100px; background: #f8fafc; border-radius: 10px; padding: 15px; text-align: center; border: 1px solid #e2e8f0; position: relative; overflow: hidden; }
      .stat-card-print::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 4px; }
      .stat-card-print.blue::before { background: #3b82f6; }
      .stat-card-print.green::before { background: #10b981; }
      .stat-card-print.red::before { background: #ef4444; }
      .stat-card-print.orange::before { background: #f97316; }
      .stat-card-print.teal::before { background: #14b8a6; }
      .stat-card-print.purple::before { background: #8b5cf6; }
      .stat-value-print { font-size: 28px; font-weight: 700; color: #1e293b; line-height: 1.2; }
      .stat-label-print { font-size: 11px; color: #64748b; margin-top: 4px; }
      .stat-percent-print { font-size: 12px; color: #10b981; font-weight: 600; margin-top: 4px; }

      .chart-section-print { background: #f8fafc; border-radius: 12px; padding: 20px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
      .chart-title-print { font-size: 14px; font-weight: 600; color: #1e293b; margin: 0 0 15px 0; padding-bottom: 10px; border-bottom: 2px solid #1976d2; }
      .bars-container-print { display: flex; flex-direction: column; gap: 12px; }
      .bar-row-print { display: flex; align-items: center; gap: 12px; }
      .bar-label-print { width: 130px; font-size: 12px; color: #475569; font-weight: 500; }
      .bar-track-print { flex: 1; height: 24px; background: #e2e8f0; border-radius: 12px; overflow: hidden; }
      .bar-fill-print { height: 100%; border-radius: 12px; display: flex; align-items: center; justify-content: flex-end; padding-right: 10px; transition: width 0.3s ease; }
      .bar-fill-print.green { background: linear-gradient(90deg, #10b981, #059669); }
      .bar-fill-print.orange { background: linear-gradient(90deg, #f97316, #ea580c); }
      .bar-fill-print.red { background: linear-gradient(90deg, #ef4444, #dc2626); }
      .bar-fill-print.blue { background: linear-gradient(90deg, #3b82f6, #1d4ed8); }
      .bar-value-print { min-width: 50px; font-size: 13px; font-weight: 700; color: #1e293b; text-align: right; }

      .details-grid-print { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 20px; }
      .detail-box-print { background: white; border: 1px solid #e2e8f0; border-radius: 10px; padding: 15px; }
      .detail-box-print h5 { font-size: 13px; font-weight: 600; color: #1976d2; margin: 0 0 12px 0; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
      .detail-table-print { width: 100%; border: none; }
      .detail-table-print tr { border: none; }
      .detail-table-print td { border: none; padding: 6px 0; font-size: 11px; }
      .detail-table-print td:first-child { color: #64748b; }
      .detail-table-print td:last-child { text-align: right; color: #1e293b; font-weight: 500; }

      .evaluation-box-print { padding: 20px; border-radius: 10px; margin-bottom: 20px; }
      .evaluation-header-print { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
      .evaluation-header-print h4 { margin: 0; font-size: 15px; font-weight: 600; }
      .niveau-badge-print { color: white; padding: 6px 16px; border-radius: 20px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
      .evaluation-text-print { font-size: 12px; color: #334155; line-height: 1.6; margin: 0; }
      .recommandations-print { margin-top: 12px; padding-top: 12px; border-top: 1px dashed rgba(0,0,0,0.1); }
      .recommandations-print strong { font-size: 11px; color: #475569; }
      .recommandations-print ul { margin: 8px 0 0 20px; padding: 0; }
      .recommandations-print li { font-size: 11px; color: #475569; margin-bottom: 4px; }

      .table-title-print { font-size: 14px; font-weight: 600; color: #1e293b; margin: 20px 0 12px 0; padding-bottom: 8px; border-bottom: 2px solid #1976d2; }
      .pointages-table-print { width: 100%; border-collapse: collapse; font-size: 11px; }
      .pointages-table-print th { background: linear-gradient(135deg, #1976d2, #1565c0); color: white; padding: 10px; font-weight: 600; text-align: center; }
      .pointages-table-print td { padding: 8px 10px; text-align: center; border: 1px solid #e2e8f0; }
      .pointages-table-print tr:nth-child(even) { background: #f8fafc; }

      @media print {
        .section { page-break-inside: avoid; }
        .print-header { page-break-after: avoid; }
        .pointages-stats-print { page-break-inside: avoid; }
        .details-grid-print { page-break-inside: avoid; }
        .evaluation-box-print { page-break-inside: avoid; }
        @page { size: ${options.pageOrientation === 'landscape' ? 'landscape' : 'portrait'}; margin: 1cm; }
      }
    `;
  }

  // Filtrage par date
  applyDateFilter(): void {
    const filterType = this.dateFilterForm.get('filterType')?.value;
    let dateDebut: string;
    let dateFin: string;

    if (filterType === 'month') {
      const month = this.dateFilterForm.get('month')?.value || '';
      dateDebut = `${month}-01`;
      const date = new Date(month + '-01');
      date.setMonth(date.getMonth() + 1);
      date.setDate(0);
      dateFin = date.toISOString().slice(0, 10);
    } else {
      dateDebut = this.dateFilterForm.get('dateDebut')?.value || '';
      dateFin = this.dateFilterForm.get('dateFin')?.value || '';
    }

    // Filtrer les données
    this.filterDataByDate(dateDebut, dateFin);
  }

  filterDataByDate(dateDebut: string, dateFin: string): void {
    if (!dateDebut || !dateFin) return;

    const filterByDate = (data: any[], dateField: string) => {
      return data.filter((item) => {
        const itemDate = item[dateField];
        if (!itemDate) return false;
        return itemDate >= dateDebut && itemDate <= dateFin;
      });
    };

    // Recharger et filtrer les données
    this.loadPointages();
    this.loadConges();
    this.loadSanctions();
    this.loadCommissions();
  }

  resetFilter(): void {
    this.dateFilterForm.patchValue({
      filterType: 'month',
      month: new Date().toISOString().slice(0, 7),
      dateDebut: '',
      dateFin: '',
    });
    this.loadAllData();
  }

  // Charts
  drawCharts(): void {
    this.drawPresenceChart();
    this.drawPerformanceChart();
  }

  drawPresenceChart(): void {
    const container = document.getElementById('presenceChart');
    if (!container || typeof google === 'undefined') return;

    const data = google.visualization.arrayToDataTable([
      ['Type', 'Jours'],
      ['Présent', this.stats.joursPresent || 22],
      ['Absent', this.stats.joursAbsent || 3],
      ['Congé', this.stats.congesEnCours || 2],
    ]);

    const options = {
      title: 'Répartition des présences',
      pieHole: 0.4,
      colors: ['#28a745', '#dc3545', '#ffc107'],
      backgroundColor: 'transparent',
      legend: { position: 'bottom' },
    };

    const chart = new google.visualization.PieChart(container);
    chart.draw(data, options);
  }

  drawPerformanceChart(): void {
    const container = document.getElementById('performanceChart');
    if (!container || typeof google === 'undefined') return;

    const data = google.visualization.arrayToDataTable([
      ['Mois', 'Performance (%)'],
      ['Jan', 85],
      ['Fév', 88],
      ['Mar', 82],
      ['Avr', 90],
      ['Mai', 87],
      ['Juin', 92],
    ]);

    const options = {
      title: 'Performance mensuelle',
      curveType: 'function',
      colors: ['#035397'],
      backgroundColor: 'transparent',
      legend: { position: 'bottom' },
    };

    const chart = new google.visualization.LineChart(container);
    chart.draw(data, options);
  }

  // Export functions
  exportSection(section: string, format: 'pdf' | 'excel'): void {
    const employeeName = `${this.employee?.prenom}_${this.employee?.nom}`;

    let data: any[] = [];
    let columns: any[] = [];
    let title = '';

    switch (section) {
      case 'pointages':
        data = this.pointagesDataSource.filteredData;
        columns = [
          { header: 'Date', key: 'date_pointage', width: 15 },
          { header: 'Arrivée', key: 'heure_entree', width: 12 },
          { header: 'Début Pause', key: 'debut_pause', width: 12 },
          { header: 'Fin Pause', key: 'fin_pause', width: 12 },
          { header: 'Départ', key: 'heure_sortie', width: 12 },
        ];
        title = `Pointages - ${employeeName}`;
        break;

      case 'conges':
        data = this.congesDataSource.filteredData;
        columns = [
          { header: 'Type', key: 'type_holiday', width: 20 },
          { header: 'Date Début', key: 'date_debut', width: 15 },
          { header: 'Date Fin', key: 'date_fin', width: 15 },
          { header: 'Jours', key: 'jours', width: 10 },
          { header: 'Statut', key: 'status_holiday', width: 15 },
        ];
        title = `Congés - ${employeeName}`;
        break;

      case 'sanctions':
        data = this.sanctionsDataSource.filteredData;
        columns = [
          { header: 'Type', key: 'type_sanction.libelle', width: 20 },
          { header: 'Motif', key: 'motif', width: 30 },
          { header: 'Date Début', key: 'date_debut', width: 15 },
          { header: 'Date Fin', key: 'date_fin', width: 15 },
        ];
        title = `Sanctions - ${employeeName}`;
        break;

      case 'commissions':
        data = this.commissionsDataSource.filteredData;
        columns = [
          { header: 'Date', key: 'created_at', width: 15 },
          { header: 'Heure Départ', key: 'heure_depart', width: 12 },
          { header: 'Temps Prévu', key: 'temps_prevu', width: 12 },
          { header: 'Heure Retour', key: 'heure_retour', width: 12 },
          { header: 'Motif', key: 'motif', width: 25 },
        ];
        title = `Commissions - ${employeeName}`;
        break;

      case 'contrats':
        data = this.contratsDataSource.filteredData;
        columns = [
          { header: 'Type', key: 'type', width: 15 },
          { header: 'Date Début', key: 'date_debut', width: 15 },
          { header: 'Date Fin', key: 'date_fin', width: 15 },
          { header: 'Salaire', key: 'salaire_base', width: 15 },
          { header: 'Lieu', key: 'lieu_affectation', width: 20 },
        ];
        title = `Contrats - ${employeeName}`;
        break;

      case 'formations':
        data = this.formationsDataSource.filteredData;
        columns = [
          { header: 'Titre', key: 'titre', width: 25 },
          { header: 'Date Début', key: 'date_debut', width: 15 },
          { header: 'Date Fin', key: 'date_fin', width: 15 },
          { header: 'Lieu', key: 'lieu', width: 20 },
        ];
        title = `Formations - ${employeeName}`;
        break;

      case 'missions':
        data = this.missionsDataSource.filteredData;
        columns = [
          { header: 'Titre', key: 'titre', width: 25 },
          { header: 'Destination', key: 'destination', width: 20 },
          { header: 'Date Début', key: 'date_debut', width: 15 },
          { header: 'Date Fin', key: 'date_fin', width: 15 },
          { header: 'Objectif', key: 'objectif', width: 30 },
          { header: 'Statut', key: 'statut', width: 12 },
        ];
        title = `Missions - ${employeeName}`;
        break;

      case 'paies':
        data = this.paiesDataSource.filteredData;
        columns = [
          { header: 'Période', key: 'periode', width: 15 },
          { header: 'Mois', key: 'mois', width: 12 },
          { header: 'Salaire Base', key: 'salaire_base', width: 15 },
          { header: 'Primes', key: 'primes', width: 12 },
          { header: 'Déductions', key: 'deductions', width: 12 },
          { header: 'Net à Payer', key: 'net_paye', width: 15 },
          { header: 'Statut', key: 'statut', width: 12 },
        ];
        title = `Salaires - ${employeeName}`;
        break;

      case 'documents':
        data = this.documentsDataSource.filteredData;
        columns = [
          { header: 'Type', key: 'type', width: 20 },
          { header: 'Titre', key: 'titre', width: 25 },
          { header: 'Description', key: 'description', width: 30 },
          { header: "Date d'ajout", key: 'created_at', width: 15 },
        ];
        title = `Documents - ${employeeName}`;
        break;
    }

    const options = {
      filename: `${section}_${employeeName}`,
      title: title,
      subtitle: `Code: ${this.employee?.code_employee}`,
      columns: columns,
      data: data,
      orientation: 'landscape' as const,
    };

    if (format === 'excel') {
      this.exportService.exportToExcel(options);
    } else {
      this.exportService.exportToPDF(options);
    }

    this.toastr.success(`Export ${format.toUpperCase()} réussi`);
  }

  exportAll(format: 'pdf' | 'excel'): void {
    const sections = ['pointages', 'conges', 'sanctions', 'commissions', 'contrats', 'formations', 'missions', 'paies'];
    sections.forEach((section) => {
      this.exportSection(section, format);
    });
    this.toastr.success('Export complet réussi');
  }

  // Print functions avec PrintJS - Génération de tableaux HTML
  printSection(section: string): void {
    let htmlContent: string;
    let styles: string;

    if (section === 'fiche-employee') {
      htmlContent = this.generateFicheEmployeeHTML();
      styles = this.getFicheEmployeePrintStyles();
    } else {
      htmlContent = this.generateSectionHTML(section);
      styles = this.getPrintStyles();
    }

    // Utiliser window.open pour une meilleure compatibilité
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error('Impossible d\'ouvrir la fenêtre d\'impression. Vérifiez les popups.');
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>${section}_${this.employee?.code_employee}</title>
        <style>${styles}</style>
      </head>
      <body>
        ${htmlContent}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
              setTimeout(function() {
                window.close();
              }, 100);
            }, 500);
          };
          window.onafterprint = function() {
            window.close();
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  }

  generateFicheEmployeeHTML(): string {
    const emp = this.employee;
    const today = new Date().toLocaleDateString('fr-FR');
    const employeeCode = emp?.code_employee || '000';
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(employeeCode)}&bgcolor=ffffff&color=000000`;

    const departement = emp?.departements?.map((d: any) => d.departement?.libelle).join(', ') || emp?.departement?.libelle || 'Non affecté';
    const fonction = emp?.fonctions?.map((f: any) => f.fonction?.libelle).join(', ') || emp?.fonction?.libelle || 'Non affecté';

    return `
      <div class="fiche-print-container">
        <!-- En-tête avec QR Code -->
        <div class="fiche-print-header">
          <div class="header-info">
            <h1>FICHE EMPLOYÉ</h1>
            <p class="company-name">Système de Gestion des Ressources Humaines</p>
          </div>
          <div class="header-qr">
            <img src="${qrCodeUrl}" alt="QR Code" class="qr-code" />
          </div>
        </div>

        <!-- Profil Employé -->
        <div class="fiche-profile">
          <div class="profile-photo">
            ${emp?.photo ? `<img src="${emp.photo}" alt="Photo" />` : '<div class="no-photo"><span>👤</span></div>'}
          </div>
          <div class="profile-info">
            <h2>${emp?.prenom || ''} ${emp?.nom || ''}</h2>
            <p class="profile-function">${fonction}</p>
            <p class="profile-dept">${departement}</p>
            <span class="profile-status ${emp?.etat === 'En service' || emp?.etat === 'Actif' ? 'active' : 'inactive'}">${emp?.etat || 'N/A'}</span>
          </div>
          <div class="profile-code">
            <span class="code-label">CODE</span>
            <span class="code-value">${employeeCode}</span>
          </div>
        </div>

        <!-- Sections d'informations -->
        <div class="fiche-sections">
          <!-- Informations Personnelles -->
          <div class="fiche-section">
            <div class="section-header"><span class="icon">👤</span> Informations Personnelles</div>
            <div class="section-grid">
              <div class="field"><span class="label">Nom complet</span><span class="value">${emp?.prenom || ''} ${emp?.nom || ''}</span></div>
              <div class="field"><span class="label">Genre</span><span class="value">${emp?.genre === 'M' ? 'Masculin' : emp?.genre === 'F' ? 'Féminin' : (emp?.genre || 'N/A')}</span></div>
              <div class="field"><span class="label">Date de naissance</span><span class="value">${this.formatDate(emp?.date_naissance)}</span></div>
              <div class="field"><span class="label">Âge</span><span class="value">${emp?.age || 0} ans</span></div>
              <div class="field"><span class="label">Situation matrimoniale</span><span class="value">${emp?.situation_matrimoniale || 'N/A'}</span></div>
              <div class="field"><span class="label">Nationalité</span><span class="value">${emp?.nationality || 'N/A'}</span></div>
            </div>
          </div>

          <!-- Coordonnées -->
          <div class="fiche-section">
            <div class="section-header"><span class="icon">📞</span> Coordonnées</div>
            <div class="section-grid">
              <div class="field"><span class="label">Téléphone</span><span class="value">${emp?.telephone || 'N/A'}</span></div>
              <div class="field"><span class="label">Email</span><span class="value">${emp?.email || 'N/A'}</span></div>
              <div class="field"><span class="label">Adresse</span><span class="value">${emp?.adresse || 'N/A'}</span></div>
              <div class="field"><span class="label">Ville</span><span class="value">${emp?.ville || 'N/A'}</span></div>
            </div>
          </div>

          <!-- Informations Professionnelles -->
          <div class="fiche-section">
            <div class="section-header"><span class="icon">💼</span> Informations Professionnelles</div>
            <div class="section-grid">
              <div class="field"><span class="label">Code employé</span><span class="value highlight">${employeeCode}</span></div>
              <div class="field"><span class="label">Fonction</span><span class="value">${fonction}</span></div>
              <div class="field"><span class="label">Département</span><span class="value">${departement}</span></div>
              <div class="field"><span class="label">Date d'embauche</span><span class="value">${this.formatDate(emp?.date_embauche)}</span></div>
              <div class="field"><span class="label">Type de contrat</span><span class="value">${emp?.contrat?.type || emp?.type_contrat || 'N/A'}</span></div>
              <div class="field"><span class="label">Statut</span><span class="value">${emp?.etat || 'N/A'}</span></div>
            </div>
          </div>

          <!-- Informations Bancaires -->
          <div class="fiche-section">
            <div class="section-header"><span class="icon">🏦</span> Informations Bancaires & Salaire</div>
            <div class="section-grid">
              <div class="field"><span class="label">Salaire de base</span><span class="value highlight">${this.formatNumber(emp?.salaire_base)} GNF</span></div>
              <div class="field"><span class="label">Numéro compte</span><span class="value">${emp?.numero_compte || 'N/A'}</span></div>
              <div class="field"><span class="label">Banque</span><span class="value">${emp?.banque || 'N/A'}</span></div>
              <div class="field"><span class="label">CNSS</span><span class="value">${emp?.numero_cnss || 'N/A'}</span></div>
            </div>
          </div>

          <!-- Contact d'urgence -->
          <div class="fiche-section">
            <div class="section-header"><span class="icon">🆘</span> Contact d'Urgence</div>
            <div class="section-grid">
              <div class="field"><span class="label">Nom</span><span class="value">${emp?.contact_urgence_nom || 'N/A'}</span></div>
              <div class="field"><span class="label">Téléphone</span><span class="value">${emp?.contact_urgence_telephone || 'N/A'}</span></div>
              <div class="field"><span class="label">Relation</span><span class="value">${emp?.contact_urgence_relation || 'N/A'}</span></div>
            </div>
          </div>
        </div>

        <!-- Pied de page -->
        <div class="fiche-footer">
          <p>Document généré le ${today} • Système de Gestion des Ressources Humaines (SGRH)</p>
          <p class="confidential">Ce document est confidentiel et destiné uniquement à un usage interne</p>
        </div>
      </div>
    `;
  }

  getFicheEmployeePrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #1e293b; line-height: 1.4; background: white; }

      .fiche-print-container { max-width: 210mm; margin: 0 auto; padding: 15mm; }

      /* En-tête */
      .fiche-print-header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 15px; border-bottom: 3px solid #1976d2; margin-bottom: 20px; }
      .header-info h1 { font-size: 22pt; color: #1976d2; font-weight: 700; margin-bottom: 4px; }
      .header-info .company-name { font-size: 10pt; color: #64748b; }
      .header-qr { display: flex; align-items: center; justify-content: center; padding: 8px; background: #ffffff; border-radius: 8px; border: 2px solid #1e293b; }
      .qr-code { width: 100px; height: 100px; display: block; }

      /* Profil */
      .fiche-profile { display: flex; align-items: center; gap: 20px; padding: 20px; background: linear-gradient(135deg, #1976d2, #1565c0); border-radius: 12px; margin-bottom: 20px; color: white; }
      .profile-photo { width: 90px; height: 90px; border-radius: 50%; overflow: hidden; border: 3px solid white; background: white; flex-shrink: 0; }
      .profile-photo img { width: 100%; height: 100%; object-fit: cover; }
      .profile-photo .no-photo { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #e2e8f0; }
      .profile-photo .no-photo span { font-size: 36px; }
      .profile-info { flex: 1; }
      .profile-info h2 { font-size: 18pt; font-weight: 700; margin-bottom: 4px; }
      .profile-info .profile-function { font-size: 11pt; opacity: 0.9; }
      .profile-info .profile-dept { font-size: 10pt; opacity: 0.8; }
      .profile-status { display: inline-block; margin-top: 8px; padding: 4px 12px; border-radius: 20px; font-size: 9pt; font-weight: 600; background: rgba(255,255,255,0.2); }
      .profile-status.active { background: #10b981; }
      .profile-status.inactive { background: #ef4444; }
      .profile-code { text-align: center; padding: 15px; background: rgba(255,255,255,0.15); border-radius: 10px; }
      .profile-code .code-label { display: block; font-size: 9pt; opacity: 0.8; margin-bottom: 4px; }
      .profile-code .code-value { display: block; font-size: 20pt; font-weight: 700; letter-spacing: 2px; }

      /* Sections */
      .fiche-sections { display: flex; flex-direction: column; gap: 15px; }
      .fiche-section { background: #f8fafc; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; }
      .section-header { display: flex; align-items: center; gap: 10px; padding: 12px 16px; background: linear-gradient(135deg, #1976d2, #1565c0); color: white; font-weight: 600; font-size: 11pt; }
      .section-header .icon { font-size: 14pt; }
      .section-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1px; background: #e2e8f0; }
      .field { display: flex; flex-direction: column; padding: 10px 14px; background: white; }
      .field .label { font-size: 8pt; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 3px; }
      .field .value { font-size: 10pt; color: #1e293b; font-weight: 500; }
      .field .value.highlight { color: #1976d2; font-weight: 700; }

      /* Pied de page */
      .fiche-footer { margin-top: 25px; padding-top: 15px; border-top: 2px solid #e2e8f0; text-align: center; }
      .fiche-footer p { font-size: 9pt; color: #64748b; margin-bottom: 4px; }
      .fiche-footer .confidential { font-size: 8pt; color: #94a3b8; font-style: italic; }

      @media print {
        body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        .fiche-print-container { padding: 10mm; }
        .fiche-section { page-break-inside: avoid; }
        @page { size: A4 portrait; margin: 10mm; }
      }
    `;
  }

  generateSectionHTML(section: string): string {
    const employeeName = `${this.employee?.prenom} ${this.employee?.nom}`;
    const employeeCode = this.employee?.code_employee;
    const today = new Date().toLocaleDateString('fr-FR');

    let tableHTML = '';

    switch (section) {
      case 'pointages':
        tableHTML = this.generatePointagesTable();
        break;
      case 'conges':
        tableHTML = this.generateCongesTable();
        break;
      case 'sanctions':
        tableHTML = this.generateSanctionsTable();
        break;
      case 'commissions':
        tableHTML = this.generateCommissionsTable();
        break;
      case 'contrats':
        tableHTML = this.generateContratsTable();
        break;
      case 'formations':
        tableHTML = this.generateFormationsTable();
        break;
      case 'missions':
        tableHTML = this.generateMissionsTable();
        break;
      case 'paies':
        tableHTML = this.generatePaiesTable();
        break;
      case 'documents':
        tableHTML = this.generateDocumentsTable();
        break;
    }

    return `
      <div class="print-container">
        <div class="print-header">
          <h2>${this.getSectionTitle(section)}</h2>
          <p><strong>Employé:</strong> ${employeeName} | <strong>Code:</strong> ${employeeCode}</p>
          <p><strong>Date d'impression:</strong> ${today}</p>
        </div>
        ${tableHTML}
        <div class="print-footer">
          <p>Document généré le ${today} - SGRH</p>
        </div>
      </div>
    `;
  }

  generatePointagesTable(): string {
    const data = this.pointagesDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucun pointage enregistré</p>';

    const r = this.pointagesReport;
    const niveauColor = r.niveau === 'tres_bon' ? '#10b981' : r.niveau === 'bon' ? '#3b82f6' : r.niveau === 'insuffisant' ? '#f97316' : '#ef4444';
    const niveauBg = r.niveau === 'tres_bon' ? '#dcfce7' : r.niveau === 'bon' ? '#dbeafe' : r.niveau === 'insuffisant' ? '#ffedd5' : '#fee2e2';

    // Générer les lignes du tableau
    let rows = data.map((p: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${this.formatDate(p.date_pointage)}</td>
        <td>${p.heure_entree || '—'}</td>
        <td>${p.debut_pause || '—'}</td>
        <td>${p.fin_pause || '—'}</td>
        <td>${p.heure_sortie || '—'}</td>
        <td><span class="badge ${this.getPointageStatusClass(p)}">${this.getPointageStatus(p)}</span></td>
      </tr>
    `).join('');

    return `
      <!-- Section Statistiques Pointages -->
      <div class="pointages-stats-print">
        <!-- Période -->
        <div class="periode-banner">
          <span class="periode-icon">📅</span>
          <span class="periode-text">Période analysée: <strong>${this.formatDateFr(r.periodeDebut)}</strong> au <strong>${this.formatDateFr(r.periodeFin)}</strong></span>
        </div>

        <!-- Cartes Statistiques -->
        <div class="stats-cards-print">
          <div class="stat-card-print blue">
            <div class="stat-value-print">${r.totalJours}</div>
            <div class="stat-label-print">Jours analysés</div>
          </div>
          <div class="stat-card-print green">
            <div class="stat-value-print">${r.joursPresent}</div>
            <div class="stat-label-print">Jours présent</div>
            <div class="stat-percent-print">${r.tauxPresence}%</div>
          </div>
          <div class="stat-card-print red">
            <div class="stat-value-print">${r.joursAbsent}</div>
            <div class="stat-label-print">Jours absent</div>
          </div>
          <div class="stat-card-print orange">
            <div class="stat-value-print">${r.joursRetard}</div>
            <div class="stat-label-print">Retards</div>
          </div>
          <div class="stat-card-print teal">
            <div class="stat-value-print">${r.joursComplets}</div>
            <div class="stat-label-print">Journées complètes</div>
            <div class="stat-percent-print">${r.tauxJourneesCompletes}%</div>
          </div>
          <div class="stat-card-print purple">
            <div class="stat-value-print">${r.totalHeuresTravail}h</div>
            <div class="stat-label-print">Heures travaillées</div>
          </div>
        </div>

        <!-- Graphique en barres -->
        <div class="chart-section-print">
          <h4 class="chart-title-print">📊 Indicateurs de Performance</h4>
          <div class="bars-container-print">
            <div class="bar-row-print">
              <span class="bar-label-print">Taux de présence</span>
              <div class="bar-track-print">
                <div class="bar-fill-print ${r.tauxPresence >= 80 ? 'green' : r.tauxPresence >= 60 ? 'orange' : 'red'}" style="width: ${r.tauxPresence}%"></div>
              </div>
              <span class="bar-value-print">${r.tauxPresence}%</span>
            </div>
            <div class="bar-row-print">
              <span class="bar-label-print">Ponctualité</span>
              <div class="bar-track-print">
                <div class="bar-fill-print ${r.tauxPonctualite >= 80 ? 'green' : r.tauxPonctualite >= 60 ? 'orange' : 'red'}" style="width: ${r.tauxPonctualite}%"></div>
              </div>
              <span class="bar-value-print">${r.tauxPonctualite}%</span>
            </div>
            <div class="bar-row-print">
              <span class="bar-label-print">Journées conformes</span>
              <div class="bar-track-print">
                <div class="bar-fill-print blue" style="width: ${r.tauxJourneesCompletes}%"></div>
              </div>
              <span class="bar-value-print">${r.tauxJourneesCompletes}%</span>
            </div>
          </div>
        </div>

        <!-- Détails en grille -->
        <div class="details-grid-print">
          <div class="detail-box-print">
            <h5>⏰ Ponctualité & Retards</h5>
            <table class="detail-table-print">
              <tr><td>Arrivées à l'heure</td><td>${r.joursPresent - r.joursRetard}</td></tr>
              <tr><td>Jours avec retard</td><td>${r.joursRetard}</td></tr>
              <tr><td>Cumul retards</td><td>${Math.floor(r.totalRetardMinutes / 60)}h${(r.totalRetardMinutes % 60).toString().padStart(2, '0')}</td></tr>
              <tr><td>Taux ponctualité</td><td><strong>${r.tauxPonctualite}%</strong></td></tr>
            </table>
          </div>
          <div class="detail-box-print">
            <h5>☕ Gestion des Pauses</h5>
            <table class="detail-table-print">
              <tr><td>Pauses enregistrées</td><td>${r.joursPresent - r.joursSansPause - r.joursPauseIncomplete}</td></tr>
              <tr><td>Pauses non marquées</td><td>${r.joursSansPause}</td></tr>
              <tr><td>Pauses incomplètes</td><td>${r.joursPauseIncomplete}</td></tr>
              <tr><td>Moyenne pause/jour</td><td>${r.moyennePauseJour} min</td></tr>
            </table>
          </div>
          <div class="detail-box-print">
            <h5>🚪 Départs & Sorties</h5>
            <table class="detail-table-print">
              <tr><td>Sorties enregistrées</td><td>${r.joursPresent - r.joursSansSortie}</td></tr>
              <tr><td>Sans pointage sortie</td><td>${r.joursSansSortie}</td></tr>
              <tr><td>Départs anticipés</td><td>${r.joursDepartAnticipe}</td></tr>
            </table>
          </div>
          <div class="detail-box-print">
            <h5>⏱️ Heures de Travail</h5>
            <table class="detail-table-print">
              <tr><td>Total heures</td><td><strong>${r.totalHeuresTravail}h</strong></td></tr>
              <tr><td>Moyenne/jour</td><td>${r.moyenneHeuresJour}h</td></tr>
              <tr><td>Jours analysés</td><td>${r.totalJours}</td></tr>
            </table>
          </div>
        </div>

        <!-- Évaluation et Conclusion -->
        <div class="evaluation-box-print" style="background: ${niveauBg}; border-left: 4px solid ${niveauColor};">
          <div class="evaluation-header-print">
            <h4 style="color: ${niveauColor};">📋 Évaluation Globale</h4>
            <span class="niveau-badge-print" style="background: ${niveauColor};">${this.getNiveauLabel(r.niveau)}</span>
          </div>
          <p class="evaluation-text-print">${r.conclusion}</p>
          ${r.recommandations.length > 0 ? `
            <div class="recommandations-print">
              <strong>Recommandations:</strong>
              <ul>
                ${r.recommandations.map(rec => `<li>${rec}</li>`).join('')}
              </ul>
            </div>
          ` : ''}
        </div>
      </div>

      <!-- Tableau détaillé des pointages -->
      <h4 class="table-title-print">📋 Détail des Pointages</h4>
      <table class="pointages-table-print">
        <thead>
          <tr>
            <th>#</th>
            <th>Date</th>
            <th>Arrivée</th>
            <th>Début Pause</th>
            <th>Fin Pause</th>
            <th>Départ</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} pointages |
        <strong>Présent:</strong> ${r.joursPresent} jours |
        <strong>Absent:</strong> ${r.joursAbsent} jours |
        <strong>Retards:</strong> ${r.joursRetard}</p>
      </div>
    `;
  }

  generateCongesTable(): string {
    const data = this.congesDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucun congé enregistré</p>';

    let rows = data.map((c: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${c.type_holiday}</td>
        <td>${this.formatDate(c.date_debut)}</td>
        <td>${this.formatDate(c.date_fin)}</td>
        <td>${c.jours || '—'}</td>
        <td><span class="badge ${this.getStatusClass(c.status_holiday)}">${c.status_holiday}</span></td>
        <td>${c.commentaire || '—'}</td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Type</th>
            <th>Date Début</th>
            <th>Date Fin</th>
            <th>Jours</th>
            <th>Statut</th>
            <th>Commentaire</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} congés |
        <strong>Congés restants:</strong> ${this.employee?.conges_restant || 0} jours</p>
      </div>
    `;
  }

  generateSanctionsTable(): string {
    const data = this.sanctionsDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucune sanction enregistrée</p>';

    let rows = data.map((s: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${s.type_sanction?.libelle || 'N/A'}</td>
        <td>${s.motif}</td>
        <td>${this.formatDate(s.date_debut)}</td>
        <td>${this.formatDate(s.date_fin)}</td>
        <td><span class="badge ${s.status_sanction === 1 ? 'bg-danger' : 'bg-secondary'}">${s.status_sanction === 1 ? 'Active' : 'Terminée'}</span></td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Type</th>
            <th>Motif</th>
            <th>Date Début</th>
            <th>Date Fin</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} sanctions |
        <strong>Actives:</strong> ${this.stats.sanctionsActives}</p>
      </div>
    `;
  }

  generateCommissionsTable(): string {
    const data = this.commissionsDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucune commission enregistrée</p>';

    let rows = data.map((c: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${this.formatDate(c.created_at)}</td>
        <td>${c.heure_depart}</td>
        <td>${c.temps_prevu}</td>
        <td>${c.heure_retour || '—'}</td>
        <td>${c.motif}</td>
        <td><span class="badge ${c.heure_retour ? 'bg-success' : 'bg-warning'}">${c.heure_retour ? 'Retourné' : 'En cours'}</span></td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Date</th>
            <th>Heure Départ</th>
            <th>Temps Prévu</th>
            <th>Heure Retour</th>
            <th>Motif</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} commissions/permissions</p>
      </div>
    `;
  }

  generateContratsTable(): string {
    const data = this.contratsDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucun contrat enregistré</p>';

    let rows = data.map((c: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${c.type}</td>
        <td>${this.formatDate(c.date_debut)}</td>
        <td>${this.formatDate(c.date_fin)}</td>
        <td>${this.formatNumber(c.salaire_base)} GNF</td>
        <td>${c.lieu_affectation || '—'}</td>
        <td><span class="badge ${this.getStatusClass(c.statut)}">${c.statut}</span></td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Type</th>
            <th>Date Début</th>
            <th>Date Fin</th>
            <th>Salaire</th>
            <th>Lieu</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} contrats</p>
      </div>
    `;
  }

  generateFormationsTable(): string {
    const data = this.formationsDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucune formation enregistrée</p>';

    let rows = data.map((f: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${f.titre}</td>
        <td>${this.formatDate(f.date_debut)}</td>
        <td>${this.formatDate(f.date_fin)}</td>
        <td>${f.lieu || '—'}</td>
        <td><span class="badge ${this.getStatusClass(f.statut)}">${f.statut || 'N/A'}</span></td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Titre</th>
            <th>Date Début</th>
            <th>Date Fin</th>
            <th>Lieu</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} formations</p>
      </div>
    `;
  }

  generateMissionsTable(): string {
    const data = this.missionsDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucune mission enregistrée</p>';

    let rows = data.map((m: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${m.titre || m.libelle || 'N/A'}</td>
        <td>${m.destination || m.lieu || '—'}</td>
        <td>${this.formatDate(m.date_debut)}</td>
        <td>${this.formatDate(m.date_fin)}</td>
        <td>${m.objectif || m.description || '—'}</td>
        <td><span class="badge ${this.getMissionStatusClass(m.statut || m.status)}">${m.statut || m.status || 'N/A'}</span></td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Titre</th>
            <th>Destination</th>
            <th>Date Début</th>
            <th>Date Fin</th>
            <th>Objectif</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} missions |
        <strong>En cours:</strong> ${this.stats.missionsEnCours}</p>
      </div>
    `;
  }

  generatePaiesTable(): string {
    const data = this.paiesDataSource.filteredData;
    if (data.length === 0) return '<p class="no-data">Aucun bulletin de paie enregistré</p>';

    let rows = data.map((p: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${p.periode || p.mois || 'N/A'}</td>
        <td>${this.formatNumber(p.salaire_base)} GNF</td>
        <td>${this.formatNumber(p.primes || p.total_primes || 0)} GNF</td>
        <td>${this.formatNumber(p.deductions || p.total_deductions || 0)} GNF</td>
        <td class="text-success fw-bold">${this.formatNumber(p.net_paye || p.montant_net || p.salaire_net)} GNF</td>
        <td><span class="badge ${this.getPaieStatusClass(p)}">${this.getPaieStatus(p)}</span></td>
      </tr>
    `).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Période</th>
            <th>Salaire Base</th>
            <th>Primes</th>
            <th>Déductions</th>
            <th>Net à Payer</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <p><strong>Total:</strong> ${data.length} bulletins |
        <strong>Payés:</strong> ${this.stats.paiesPayees} |
        <strong>Non payés:</strong> ${this.stats.paiesNonPayees}</p>
      </div>
    `;
  }

  getMissionStatusClass(status: string): string {
    if (!status) return 'bg-secondary';
    const s = status.toLowerCase();
    if (s === 'en cours' || s === 'active') return 'bg-info';
    if (s === 'terminée' || s === 'terminee' || s === 'completed') return 'bg-success';
    if (s === 'annulée' || s === 'annulee' || s === 'cancelled') return 'bg-danger';
    if (s === 'planifiée' || s === 'planifiee' || s === 'pending') return 'bg-warning';
    return 'bg-secondary';
  }

  getPaieStatus(p: any): string {
    if (p.statut === 'payé' || p.statut === 'paye' || p.is_paid === 1 || p.is_paid === true) return 'Payé';
    if (p.statut === 'non payé' || p.statut === 'en attente' || p.is_paid === 0 || p.is_paid === false) return 'Non payé';
    return p.statut || 'En attente';
  }

  getPaieStatusClass(p: any): string {
    if (p.statut === 'payé' || p.statut === 'paye' || p.is_paid === 1 || p.is_paid === true) return 'bg-success';
    if (p.statut === 'non payé' || p.statut === 'en attente' || p.is_paid === 0 || p.is_paid === false) return 'bg-danger';
    return 'bg-warning';
  }

  printFicheComplete(): void {
    const htmlContent = this.generateFicheCompleteHTML();

    printJS({
      printable: htmlContent,
      type: 'raw-html',
      documentTitle: `Fiche_Complete_${this.employee?.code_employee}`,
      style: this.getPrintStyles(),
    });
  }

  generateFicheCompleteHTML(): string {
    const emp = this.employee;
    const today = new Date().toLocaleDateString('fr-FR');
    const departement = emp?.departements?.map((d: any) => d.departement?.libelle).join(', ') || 'Non affecté';
    const fonction = emp?.fonctions?.map((f: any) => f.fonction?.libelle).join(', ') || 'Non affecté';

    return `
      <div class="print-container">
        <div class="print-header">
          <h1>FICHE COMPLÈTE DE L'EMPLOYÉ</h1>
          <p><strong>Date d'impression:</strong> ${today}</p>
        </div>

        <!-- Informations de l'employé -->
        <div class="section">
          <h3 class="section-title">Informations Personnelles</h3>
          <table class="info-table">
            <tr>
              <td><strong>Nom complet:</strong></td>
              <td>${emp?.prenom} ${emp?.nom}</td>
              <td><strong>Code:</strong></td>
              <td>${emp?.code_employee}</td>
            </tr>
            <tr>
              <td><strong>Genre:</strong></td>
              <td>${emp?.genre || 'N/A'}</td>
              <td><strong>Téléphone:</strong></td>
              <td>${emp?.telephone || 'N/A'}</td>
            </tr>
            <tr>
              <td><strong>Email:</strong></td>
              <td>${emp?.email || 'N/A'}</td>
              <td><strong>Ville:</strong></td>
              <td>${emp?.ville || 'N/A'}</td>
            </tr>
            <tr>
              <td><strong>Date de naissance:</strong></td>
              <td>${this.formatDate(emp?.date_naissance)}</td>
              <td><strong>Nationalité:</strong></td>
              <td>${emp?.nationality || 'N/A'}</td>
            </tr>
          </table>
        </div>

        <div class="section">
          <h3 class="section-title">Informations Professionnelles</h3>
          <table class="info-table">
            <tr>
              <td><strong>Département:</strong></td>
              <td>${departement}</td>
              <td><strong>Fonction:</strong></td>
              <td>${fonction}</td>
            </tr>
            <tr>
              <td><strong>Date d'embauche:</strong></td>
              <td>${this.formatDate(emp?.date_embauche)}</td>
              <td><strong>Statut:</strong></td>
              <td><span class="badge ${this.getStatusClass(emp?.etat)}">${emp?.etat || 'Non défini'}</span></td>
            </tr>
            <tr>
              <td><strong>Contrat:</strong></td>
              <td>${emp?.contrat?.type || 'Non défini'}</td>
              <td><strong>Salaire de base:</strong></td>
              <td>${this.formatNumber(emp?.salaire_base)} GNF</td>
            </tr>
            <tr>
              <td><strong>Congés restants:</strong></td>
              <td>${emp?.conges_restant || 0} jours</td>
              <td><strong>Projets actifs:</strong></td>
              <td>${emp?.projets_actifs || 0}</td>
            </tr>
          </table>
        </div>

        <!-- Statistiques -->
        <div class="section">
          <h3 class="section-title">Statistiques</h3>
          <table class="stats-table">
            <tr>
              <th>Pointages</th>
              <th>Jours présent</th>
              <th>Congés</th>
              <th>Sanctions</th>
              <th>Commissions</th>
              <th>Formations</th>
              <th>Missions</th>
              <th>Salaires payés</th>
            </tr>
            <tr>
              <td>${this.stats.totalPointages}</td>
              <td>${this.stats.joursPresent}</td>
              <td>${this.stats.totalConges}</td>
              <td>${this.stats.sanctionsActives}</td>
              <td>${this.stats.totalCommissions}</td>
              <td>${this.stats.totalFormations}</td>
              <td>${this.stats.totalMissions}</td>
              <td>${this.stats.paiesPayees}/${this.stats.totalPaies}</td>
            </tr>
          </table>
        </div>

        <!-- Pointages -->
        <div class="section">
          <h3 class="section-title">Historique des Pointages (${this.pointagesDataSource.filteredData.length})</h3>
          ${this.generatePointagesTable()}
        </div>

        <!-- Congés -->
        <div class="section">
          <h3 class="section-title">Historique des Congés (${this.congesDataSource.filteredData.length})</h3>
          ${this.generateCongesTable()}
        </div>

        <!-- Sanctions -->
        <div class="section">
          <h3 class="section-title">Historique des Sanctions (${this.sanctionsDataSource.filteredData.length})</h3>
          ${this.generateSanctionsTable()}
        </div>

        <!-- Commissions -->
        <div class="section">
          <h3 class="section-title">Historique des Commissions (${this.commissionsDataSource.filteredData.length})</h3>
          ${this.generateCommissionsTable()}
        </div>

        <!-- Contrats -->
        <div class="section">
          <h3 class="section-title">Historique des Contrats (${this.contratsDataSource.filteredData.length})</h3>
          ${this.generateContratsTable()}
        </div>

        <!-- Formations -->
        <div class="section">
          <h3 class="section-title">Historique des Formations (${this.formationsDataSource.filteredData.length})</h3>
          ${this.generateFormationsTable()}
        </div>

        <!-- Missions -->
        <div class="section">
          <h3 class="section-title">Historique des Missions (${this.missionsDataSource.filteredData.length})</h3>
          ${this.generateMissionsTable()}
        </div>

        <!-- Salaires -->
        <div class="section">
          <h3 class="section-title">Historique des Salaires (${this.paiesDataSource.filteredData.length})</h3>
          ${this.generatePaiesTable()}
        </div>

        <div class="print-footer">
          <p>Document généré le ${today} - Système de Gestion des Ressources Humaines (SGRH)</p>
        </div>
      </div>
    `;
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; color: #333; }
      .print-container { padding: 20px; max-width: 100%; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #035397; padding-bottom: 15px; }
      .print-header h1 { color: #035397; font-size: 22px; margin-bottom: 10px; }
      .print-header h2 { color: #035397; font-size: 18px; margin-bottom: 10px; }
      .print-header p { color: #666; font-size: 11px; }
      .section { margin-bottom: 25px; page-break-inside: avoid; }
      .section-title { background-color: #035397; color: white; padding: 8px 12px; font-size: 14px; margin-bottom: 10px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px; }
      th { background-color: #035397; color: white; font-weight: bold; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .info-table td { border: none; padding: 5px 10px; }
      .info-table tr { border-bottom: 1px solid #eee; }
      .stats-table { text-align: center; }
      .stats-table th { background-color: #6c757d; }
      .stats-table td { font-size: 16px; font-weight: bold; color: #035397; }
      .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; }
      .bg-success { background-color: #28a745; color: white; }
      .bg-danger { background-color: #dc3545; color: white; }
      .bg-warning { background-color: #ffc107; color: #333; }
      .bg-info { background-color: #17a2b8; color: white; }
      .bg-primary { background-color: #035397; color: white; }
      .bg-secondary { background-color: #6c757d; color: white; }
      .summary { background-color: #f8f9fa; padding: 10px; border-radius: 4px; margin-top: 10px; }
      .summary p { margin: 0; font-size: 11px; }
      .no-data { text-align: center; color: #999; padding: 20px; font-style: italic; }
      .print-footer { text-align: center; margin-top: 30px; padding-top: 15px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
      @media print {
        .section { page-break-inside: avoid; }
        .print-header { page-break-after: avoid; }
      }
    `;
  }

  // Helper functions
  formatDate(date: string | null | undefined): string {
    if (!date) return '—';
    try {
      return new Date(date).toLocaleDateString('fr-FR');
    } catch {
      return date;
    }
  }

  formatNumber(num: number | null | undefined): string {
    if (num === null || num === undefined) return '0';
    return num.toLocaleString('fr-FR');
  }

  getSectionTitle(section: string): string {
    const titles: { [key: string]: string } = {
      pointages: 'Historique des Pointages',
      conges: 'Historique des Congés',
      sanctions: 'Historique des Sanctions',
      commissions: 'Historique des Commissions',
      contrats: 'Historique des Contrats',
      formations: 'Historique des Formations',
      missions: 'Historique des Missions',
      paies: 'Historique des Salaires',
      documents: 'Liste des Documents',
    };
    return titles[section] || section;
  }

  // Navigation
  goBack(): void {
    this.router.navigate(['/sgrh/hr-employees']);
  }

  // Génération d'un avatar SVG avec les initiales
  generateAvatarSvg(prenom: string, nom: string): string {
    const initials = `${(prenom || '').charAt(0)}${(nom || '').charAt(0)}`.toUpperCase();
    const colors = [
      { bg: '#6366f1', text: '#fff' },
      { bg: '#8b5cf6', text: '#fff' },
      { bg: '#ec4899', text: '#fff' },
      { bg: '#14b8a6', text: '#fff' },
      { bg: '#f59e0b', text: '#fff' },
      { bg: '#10b981', text: '#fff' },
      { bg: '#3b82f6', text: '#fff' },
      { bg: '#ef4444', text: '#fff' },
      { bg: '#06b6d4', text: '#fff' },
      { bg: '#84cc16', text: '#fff' }
    ];
    const hash = (prenom || '').length + (nom || '').length;
    const color = colors[hash % colors.length];

    return `data:image/svg+xml,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="20" fill="${color.bg}"/>
        <text x="50" y="50" dy=".35em" text-anchor="middle"
              font-family="Arial, sans-serif" font-size="38" font-weight="600"
              fill="${color.text}">${initials}</text>
      </svg>
    `)}`;
  }

  // Calcul de l'ancienneté
  getAnciennete(): { annees: number; mois: number; jours: number } {
    if (!this.employee?.date_embauche) {
      return { annees: 0, mois: 0, jours: 0 };
    }

    const dateEmbauche = new Date(this.employee.date_embauche);
    const today = new Date();

    let annees = today.getFullYear() - dateEmbauche.getFullYear();
    let mois = today.getMonth() - dateEmbauche.getMonth();
    let jours = today.getDate() - dateEmbauche.getDate();

    if (jours < 0) {
      mois--;
      const lastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      jours += lastMonth.getDate();
    }

    if (mois < 0) {
      annees--;
      mois += 12;
    }

    return { annees, mois, jours };
  }

  getAncienneteAnnees(): number {
    return this.getAnciennete().annees;
  }

  getAncienneteMois(): number {
    return this.getAnciennete().mois;
  }

  getAncienneteJours(): number {
    return this.getAnciennete().jours;
  }

  // Prime d'ancienneté: 2% du salaire de base après 2 ans
  getPrimeAnciennete(): number {
    const anciennete = this.getAnciennete();
    if (anciennete.annees < 2) {
      return 0;
    }

    const salaireBase = parseFloat(this.employee?.contrat?.salaire_base) ||
                        parseFloat(this.employee?.salaire_base) || 0;

    // 2% par année d'ancienneté à partir de 2 ans
    const pourcentage = anciennete.annees * 2; // 2% par année
    return (salaireBase * pourcentage) / 100;
  }

  getStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'En service': 'bg-success',
      'Actif': 'bg-success',
      'valider': 'bg-success',
      'En congé': 'bg-warning',
      'en attente': 'bg-warning',
      'En mission': 'bg-info',
      'En retraite': 'bg-secondary',
      'Suspendu': 'bg-danger',
      'rejeter': 'bg-danger',
      'terminer': 'bg-secondary',
    };
    return statusMap[status] || 'bg-secondary';
  }

  getPointageStatus(p: any): string {
    const isToday = this.isPointageToday(p);

    if (!p.heure_entree) return 'Absent';
    if (p.heure_sortie) return isToday ? 'Terminé' : 'Passé';
    if (!isToday) return 'Passé';
    return 'Présent';
  }

  getPointageStatusClass(p: any): string {
    const isToday = this.isPointageToday(p);

    if (!p.heure_entree) return 'pointage-absent';
    if (p.heure_sortie) return isToday ? 'pointage-termine' : 'pointage-passe';
    if (!isToday) return 'pointage-passe';
    return 'pointage-present';
  }

  // Vérifier si le pointage est d'aujourd'hui
  isPointageToday(p: any): boolean {
    if (!p.date_pointage) return false;
    const today = new Date().toISOString().slice(0, 10);
    const pointageDate = p.date_pointage.slice(0, 10);
    return pointageDate === today;
  }

  // Vérifier si le pointage est pour aujourd'hui et en cours
  isPointageEnCours(p: any): boolean {
    if (!p.date_pointage || !p.heure_entree) return false;
    return this.isPointageToday(p) && !p.heure_sortie;
  }

  // Getters pour les heures de travail (depuis les paramètres)
  get HEURE_DEBUT_TRAVAIL(): string {
    return this.appSettings.getWorkStartTime();
  }

  get HEURE_FIN_TRAVAIL(): string {
    return this.appSettings.getWorkEndTime();
  }

  // Formater l'heure (enlever les secondes si présentes)
  formatHeure(heure: string | null): string {
    if (!heure) return '—';
    // Si format HH:MM:SS, retourner HH:MM
    if (heure.length === 8) {
      return heure.slice(0, 5);
    }
    return heure;
  }

  // Vérifier s'il y a du retard
  hasRetard(p: any): boolean {
    return p.retard_total > 0 || p.retard_entree > 0;
  }

  // Calculer les heures travaillées
  calculateHeureTravail(p: any): string {
    if (!p.heure_entree) return '00:00';

    // Utiliser l'heure de sortie si disponible, sinon utiliser 17:30 pour les jours passés
    let heureFin = p.heure_sortie;

    // Si pas d'heure de sortie et ce n'est pas aujourd'hui, utiliser 17:30
    if (!heureFin && !this.isPointageToday(p)) {
      heureFin = this.HEURE_FIN_TRAVAIL + ':00';
    }

    // Si toujours pas d'heure de fin (aujourd'hui en cours), retourner ce que l'API donne ou calculer
    if (!heureFin) {
      return p.heure_travail || '00:00';
    }

    // Convertir les heures en minutes
    const entreeMinutes = this.heureToMinutes(p.heure_entree);
    const sortieMinutes = this.heureToMinutes(heureFin);

    // Calculer la durée de pause si disponible
    let pauseMinutes = 0;
    if (p.debut_pause && p.fin_pause) {
      const debutPauseMin = this.heureToMinutes(p.debut_pause);
      const finPauseMin = this.heureToMinutes(p.fin_pause);
      pauseMinutes = finPauseMin - debutPauseMin;
    }

    // Calculer le temps travaillé
    let travailMinutes = sortieMinutes - entreeMinutes - pauseMinutes;
    if (travailMinutes < 0) travailMinutes = 0;

    return this.minutesToHeure(travailMinutes);
  }

  // Convertir heure (HH:MM ou HH:MM:SS) en minutes
  heureToMinutes(heure: string): number {
    if (!heure) return 0;
    const parts = heure.split(':');
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    return hours * 60 + minutes;
  }

  // Convertir minutes en format HH:MM
  minutesToHeure(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  // Obtenir l'heure de sortie affichée (réelle ou estimée)
  getHeureSortieAffichee(p: any): string {
    if (p.heure_sortie) {
      return this.formatHeure(p.heure_sortie);
    }
    // Si pas de sortie et jour passé, afficher 17:30 avec indication
    if (!this.isPointageToday(p) && p.heure_entree) {
      return this.HEURE_FIN_TRAVAIL;
    }
    return '—';
  }

  // Vérifier si l'heure de sortie est estimée
  isHeureSortieEstimee(p: any): boolean {
    return !p.heure_sortie && !this.isPointageToday(p) && p.heure_entree;
  }

  // Calculer le retard par rapport à l'heure de début de travail (depuis les paramètres)
  calculateRetard(p: any): string {
    if (!p.heure_entree) return '00:00';

    // Si l'API fournit déjà le retard, l'utiliser
    if (p.retard_entree_format && p.retard_entree_format !== '00:00') {
      return p.retard_entree_format;
    }

    // Utiliser les paramètres pour l'heure de début + tolérance
    const heureDebutTravail = this.appSettings.getWorkStartMinutes();
    const toleranceMinutes = this.appSettings.getLateToleranceMinutes();
    const heureEntree = this.heureToMinutes(p.heure_entree);

    // Si arrivé après l'heure de début + tolérance, calculer le retard
    if (heureEntree > heureDebutTravail + toleranceMinutes) {
      const retardMinutes = heureEntree - heureDebutTravail - toleranceMinutes;
      return this.minutesToHeure(retardMinutes);
    }

    return '00:00';
  }

  // Vérifier s'il y a du retard (calculé ou depuis l'API)
  hasRetardCalcule(p: any): boolean {
    const retard = this.calculateRetard(p);
    return retard !== '00:00';
  }

  // Calculer le total des primes (nature = 1)
  getTotalPrimes(paie: any): number {
    if (!paie.primes || !Array.isArray(paie.primes)) return 0;
    return paie.primes
      .filter((p: any) => p.nature === 1)
      .reduce((sum: number, p: any) => sum + parseFloat(p.montant || 0), 0);
  }

  // Calculer le total des déductions (nature = 0)
  getTotalDeductions(paie: any): number {
    if (!paie.primes || !Array.isArray(paie.primes)) return 0;
    return paie.primes
      .filter((p: any) => p.nature === 0)
      .reduce((sum: number, p: any) => sum + parseFloat(p.montant || 0), 0);
  }

  // Obtenir le statut du bulletin de paie
  getPaySlipStatus(status: number): string {
    switch (status) {
      case 0: return 'En attente';
      case 1: return 'Partiel';
      case 2: return 'Soldé';
      default: return 'Inconnu';
    }
  }

  // Obtenir la classe CSS pour le statut du bulletin
  getPaySlipStatusClass(status: number): string {
    switch (status) {
      case 0: return 'bg-warning';
      case 1: return 'bg-info';
      case 2: return 'bg-success';
      default: return 'bg-secondary';
    }
  }

  // =============================================
  // RAPPORT STATISTIQUE DES POINTAGES
  // =============================================

  // Calculer les statistiques détaillées des pointages
  calculatePointagesStats(): void {
    const data = this.pointagesDataSource.data;
    if (!data || data.length === 0) {
      this.resetPointagesReport();
      return;
    }

    // Période
    this.pointagesReport.periodeDebut = this.filterPointages.dateDebut;
    this.pointagesReport.periodeFin = this.filterPointages.dateFin;

    // Initialiser les compteurs
    let joursPresent = 0;
    let joursAbsent = 0;
    let joursRetard = 0;
    let joursSansPause = 0;
    let joursPauseIncomplete = 0;
    let joursDepartAnticipe = 0;
    let joursSansSortie = 0;
    let joursComplets = 0;
    let totalRetardMinutes = 0;
    let totalHeuresTravailMinutes = 0;
    let totalPauseMinutes = 0;

    const heureFinTravail = this.appSettings.getWorkEndMinutes(); // ex: 17:30 = 1050

    data.forEach((p: any) => {
      if (p.heure_entree) {
        joursPresent++;

        // Vérifier retard
        const retard = this.calculateRetard(p);
        if (retard !== '00:00') {
          joursRetard++;
          totalRetardMinutes += this.heureToMinutes(retard);
        }

        // Vérifier pause
        if (!p.debut_pause && !p.fin_pause) {
          joursSansPause++;
        } else if ((p.debut_pause && !p.fin_pause) || (!p.debut_pause && p.fin_pause)) {
          joursPauseIncomplete++;
        } else if (p.debut_pause && p.fin_pause) {
          const pauseDebut = this.heureToMinutes(p.debut_pause);
          const pauseFin = this.heureToMinutes(p.fin_pause);
          if (pauseFin > pauseDebut) {
            totalPauseMinutes += (pauseFin - pauseDebut);
          }
        }

        // Vérifier sortie
        if (!p.heure_sortie && !this.isPointageToday(p)) {
          joursSansSortie++;
        } else if (p.heure_sortie) {
          const sortieMinutes = this.heureToMinutes(p.heure_sortie);
          if (sortieMinutes < heureFinTravail - 30) { // Plus de 30min avant la fin
            joursDepartAnticipe++;
          }
        }

        // Vérifier journée complète (entrée + pause + sortie, sans retard significatif)
        if (p.heure_entree && p.debut_pause && p.fin_pause && p.heure_sortie) {
          const retardMin = this.heureToMinutes(retard);
          if (retardMin <= 15) { // Tolérance de 15min
            joursComplets++;
          }
        }

        // Calculer heures de travail
        const heureTravail = this.calculateHeureTravail(p);
        if (heureTravail !== '00:00') {
          totalHeuresTravailMinutes += this.heureToMinutes(heureTravail);
        }
      } else {
        joursAbsent++;
      }
    });

    // Remplir le rapport
    this.pointagesReport.totalJours = data.length;
    this.pointagesReport.joursPresent = joursPresent;
    this.pointagesReport.joursAbsent = joursAbsent;
    this.pointagesReport.joursRetard = joursRetard;
    this.pointagesReport.joursSansPause = joursSansPause;
    this.pointagesReport.joursPauseIncomplete = joursPauseIncomplete;
    this.pointagesReport.joursDepartAnticipe = joursDepartAnticipe;
    this.pointagesReport.joursSansSortie = joursSansSortie;
    this.pointagesReport.joursComplets = joursComplets;
    this.pointagesReport.totalRetardMinutes = totalRetardMinutes;
    this.pointagesReport.totalPauseMinutes = totalPauseMinutes;
    this.pointagesReport.totalHeuresTravail = Math.round(totalHeuresTravailMinutes / 60 * 10) / 10;

    // Calcul des taux
    if (data.length > 0) {
      this.pointagesReport.tauxPresence = Math.round((joursPresent / data.length) * 100);
      this.pointagesReport.tauxJourneesCompletes = Math.round((joursComplets / data.length) * 100);
    }

    if (joursPresent > 0) {
      this.pointagesReport.tauxPonctualite = Math.round(((joursPresent - joursRetard) / joursPresent) * 100);
      this.pointagesReport.moyenneHeuresJour = Math.round((totalHeuresTravailMinutes / joursPresent / 60) * 10) / 10;
      this.pointagesReport.moyennePauseJour = Math.round(totalPauseMinutes / joursPresent);
    }

    // Générer la conclusion
    this.generatePointagesConclusion();

    // Dessiner le graphique
    setTimeout(() => this.drawPointagesChart(), 500);
  }

  // Réinitialiser le rapport
  resetPointagesReport(): void {
    this.pointagesReport = {
      totalJours: 0,
      joursPresent: 0,
      joursAbsent: 0,
      joursRetard: 0,
      joursSansPause: 0,
      joursPauseIncomplete: 0,
      joursDepartAnticipe: 0,
      joursSansSortie: 0,
      joursComplets: 0,
      totalHeuresTravail: 0,
      totalRetardMinutes: 0,
      totalPauseMinutes: 0,
      tauxPresence: 0,
      tauxPonctualite: 0,
      tauxJourneesCompletes: 0,
      moyenneHeuresJour: 0,
      moyennePauseJour: 0,
      conclusion: 'Aucune donnée disponible pour la période sélectionnée.',
      recommandations: [],
      niveau: 'bon',
      periodeDebut: this.filterPointages.dateDebut,
      periodeFin: this.filterPointages.dateFin
    };
  }

  // Générer la conclusion du rapport - Adapté au niveau réel
  generatePointagesConclusion(): void {
    const r = this.pointagesReport;
    let conclusion = '';
    let niveau: 'tres_bon' | 'bon' | 'insuffisant' | 'critique' = 'bon';
    const recommandations: string[] = [];

    // Score global calculé sur plusieurs critères
    let scoreGlobal = 0;
    let criteres = 0;

    // 1. Analyse présence (max 30 points)
    criteres++;
    if (r.tauxPresence === 100) {
      scoreGlobal += 30;
    } else if (r.tauxPresence >= 95) {
      scoreGlobal += 25;
    } else if (r.tauxPresence >= 85) {
      scoreGlobal += 20;
    } else if (r.tauxPresence >= 70) {
      scoreGlobal += 10;
    }

    // 2. Analyse ponctualité (max 25 points)
    criteres++;
    if (r.tauxPonctualite === 100) {
      scoreGlobal += 25;
    } else if (r.tauxPonctualite >= 90) {
      scoreGlobal += 20;
    } else if (r.tauxPonctualite >= 75) {
      scoreGlobal += 15;
    } else if (r.tauxPonctualite >= 50) {
      scoreGlobal += 5;
    }

    // 3. Analyse pauses (max 20 points)
    criteres++;
    const tauxPausesCorrects = r.joursPresent > 0 ?
      Math.round(((r.joursPresent - r.joursSansPause - r.joursPauseIncomplete) / r.joursPresent) * 100) : 0;
    if (tauxPausesCorrects === 100) {
      scoreGlobal += 20;
    } else if (tauxPausesCorrects >= 80) {
      scoreGlobal += 15;
    } else if (tauxPausesCorrects >= 50) {
      scoreGlobal += 10;
    }

    // 4. Analyse journées complètes (max 25 points)
    criteres++;
    if (r.tauxJourneesCompletes === 100) {
      scoreGlobal += 25;
    } else if (r.tauxJourneesCompletes >= 80) {
      scoreGlobal += 20;
    } else if (r.tauxJourneesCompletes >= 60) {
      scoreGlobal += 10;
    }

    // Déterminer le niveau basé sur le score
    if (scoreGlobal === 100) {
      niveau = 'tres_bon';
      conclusion = 'Performance parfaite sur la période analysée. ';
    } else if (scoreGlobal >= 80) {
      niveau = 'tres_bon';
      conclusion = `Très bonne performance globale (${scoreGlobal}/100). `;
    } else if (scoreGlobal >= 60) {
      niveau = 'bon';
      conclusion = `Performance satisfaisante (${scoreGlobal}/100). `;
    } else if (scoreGlobal >= 40) {
      niveau = 'insuffisant';
      conclusion = `Performance insuffisante (${scoreGlobal}/100). Des améliorations sont nécessaires. `;
    } else {
      niveau = 'critique';
      conclusion = `Performance critique (${scoreGlobal}/100). Une intervention urgente est requise. `;
    }

    // Détailler les problèmes et recommandations
    if (r.joursAbsent > 0) {
      const tauxAbsence = Math.round((r.joursAbsent / r.totalJours) * 100);
      conclusion += `${r.joursAbsent} jour(s) d'absence (${tauxAbsence}%). `;
      if (tauxAbsence > 10) {
        recommandations.push('Réduire le taux d\'absentéisme');
      }
    }

    if (r.joursRetard > 0) {
      const totalRetardHeures = Math.round(r.totalRetardMinutes / 60 * 10) / 10;
      conclusion += `${r.joursRetard} retard(s) cumulant ${totalRetardHeures}h. `;
      if (r.joursRetard > r.joursPresent * 0.2) {
        recommandations.push('Améliorer la ponctualité à l\'arrivée');
      }
    }

    if (r.joursSansPause > 0) {
      conclusion += `${r.joursSansPause} jour(s) sans pause enregistrée. `;
      recommandations.push('Enregistrer systématiquement les pauses');
    }

    if (r.joursPauseIncomplete > 0) {
      conclusion += `${r.joursPauseIncomplete} jour(s) avec pause incomplète. `;
    }

    if (r.joursDepartAnticipe > 0) {
      conclusion += `${r.joursDepartAnticipe} départ(s) anticipé(s). `;
      if (r.joursDepartAnticipe > 2) {
        recommandations.push('Respecter l\'heure de fin de journée');
      }
    }

    if (r.joursSansSortie > 0) {
      conclusion += `${r.joursSansSortie} jour(s) sans pointage de sortie. `;
      recommandations.push('Enregistrer systématiquement les sorties');
    }

    // Résumé des heures
    if (r.moyenneHeuresJour > 0) {
      if (r.moyenneHeuresJour >= 8) {
        conclusion += `Moyenne journalière conforme: ${r.moyenneHeuresJour}h.`;
      } else if (r.moyenneHeuresJour >= 6) {
        conclusion += `Moyenne journalière acceptable: ${r.moyenneHeuresJour}h.`;
      } else {
        conclusion += `Moyenne journalière insuffisante: ${r.moyenneHeuresJour}h.`;
        recommandations.push('Augmenter le temps de travail effectif');
      }
    }

    this.pointagesReport.conclusion = conclusion;
    this.pointagesReport.recommandations = recommandations;
    this.pointagesReport.niveau = niveau;
  }

  // Dessiner le graphique des pointages - Version améliorée
  drawPointagesChart(): void {
    const r = this.pointagesReport;
    if (r.totalJours === 0) {
      console.warn('Aucune donnée pour le graphique');
      return;
    }

    // Fonction de dessin du graphique
    const renderChart = () => {
      const chartElement = document.getElementById('pointagesStatsChart');
      if (!chartElement) {
        console.warn('Element pointagesStatsChart non trouvé, réessai...');
        setTimeout(renderChart, 300);
        return;
      }

      // Préparer les données - filtrer les valeurs à 0
      const chartData: any[][] = [['Statut', 'Jours']];
      const colors: string[] = [];

      if (r.joursComplets > 0) {
        chartData.push(['Journées conformes', r.joursComplets]);
        colors.push('#10b981');
      }
      if (r.joursRetard > 0) {
        chartData.push(['Retards', r.joursRetard]);
        colors.push('#f97316');
      }
      if (r.joursSansPause > 0) {
        chartData.push(['Sans pause', r.joursSansPause]);
        colors.push('#8b5cf6');
      }
      if (r.joursPauseIncomplete > 0) {
        chartData.push(['Pause incomplète', r.joursPauseIncomplete]);
        colors.push('#a855f7');
      }
      if (r.joursDepartAnticipe > 0) {
        chartData.push(['Départ anticipé', r.joursDepartAnticipe]);
        colors.push('#ec4899');
      }
      if (r.joursSansSortie > 0) {
        chartData.push(['Sans sortie', r.joursSansSortie]);
        colors.push('#f43f5e');
      }
      if (r.joursAbsent > 0) {
        chartData.push(['Absent', r.joursAbsent]);
        colors.push('#ef4444');
      }

      // Si aucune donnée sauf l'en-tête
      if (chartData.length === 1) {
        chartData.push(['Aucune donnée', 1]);
        colors.push('#cbd5e1');
      }

      try {
        const data = google.visualization.arrayToDataTable(chartData);

        const options = {
          pieHole: 0.45,
          colors: colors,
          legend: { position: 'right', textStyle: { fontSize: 11, color: '#475569' } },
          chartArea: { width: '90%', height: '85%' },
          pieSliceText: 'value',
          tooltip: { textStyle: { fontSize: 12 } },
          pieSliceBorderColor: '#ffffff',
          sliceVisibilityThreshold: 0
        };

        const chart = new google.visualization.PieChart(chartElement);
        chart.draw(data, options);
      } catch (e) {
        console.error('Erreur lors du dessin du graphique:', e);
      }
    };

    // Vérifier si Google Charts est disponible
    if (typeof google === 'undefined' || !google.visualization) {
      console.warn('Google Charts non chargé, chargement...');
      // Charger Google Charts si pas déjà fait
      const script = document.querySelector('script[src*="google.com/jsapi"]');
      if (!script) {
        const s = document.createElement('script');
        s.src = 'https://www.gstatic.com/charts/loader.js';
        s.onload = () => {
          google.charts.load('current', { packages: ['corechart'] });
          google.charts.setOnLoadCallback(renderChart);
        };
        document.head.appendChild(s);
      } else {
        google.charts.setOnLoadCallback(renderChart);
      }
    } else if (google.visualization.PieChart) {
      // Google Charts déjà chargé, dessiner directement
      renderChart();
    } else {
      // Google Charts en cours de chargement
      google.charts.setOnLoadCallback(renderChart);
    }
  }

  // Formater le rapport pour SMS/Message - Version adaptée
  getFormattedReport(): string {
    const r = this.pointagesReport;
    const emp = this.employee;

    let report = `RAPPORT DE PRÉSENCE\n`;
    report += `════════════════════\n\n`;
    report += `Employé: ${emp?.prenom} ${emp?.nom}\n`;
    report += `Code: ${emp?.code_employee}\n`;
    report += `Fonction: ${emp?.fonction?.libelle || 'N/A'}\n`;
    report += `Période: ${this.formatDateFr(r.periodeDebut)} au ${this.formatDateFr(r.periodeFin)}\n\n`;

    report += `PRÉSENCE\n`;
    report += `────────\n`;
    report += `• Jours analysés: ${r.totalJours}\n`;
    report += `• Présent: ${r.joursPresent} (${r.tauxPresence}%)\n`;
    report += `• Absent: ${r.joursAbsent}\n`;
    report += `• Journées complètes: ${r.joursComplets} (${r.tauxJourneesCompletes}%)\n\n`;

    report += `PONCTUALITÉ\n`;
    report += `───────────\n`;
    report += `• À l'heure: ${r.joursPresent - r.joursRetard} (${r.tauxPonctualite}%)\n`;
    report += `• Retards: ${r.joursRetard}\n`;
    if (r.totalRetardMinutes > 0) {
      const heures = Math.floor(r.totalRetardMinutes / 60);
      const minutes = r.totalRetardMinutes % 60;
      report += `• Cumul retards: ${heures}h${minutes.toString().padStart(2, '0')}\n`;
    }
    report += `\n`;

    report += `PAUSES\n`;
    report += `──────\n`;
    report += `• Enregistrées: ${r.joursPresent - r.joursSansPause - r.joursPauseIncomplete}\n`;
    report += `• Non marquées: ${r.joursSansPause}\n`;
    report += `• Incomplètes: ${r.joursPauseIncomplete}\n`;
    if (r.moyennePauseJour > 0) {
      report += `• Moyenne: ${r.moyennePauseJour} min/jour\n`;
    }
    report += `\n`;

    report += `DÉPARTS\n`;
    report += `───────\n`;
    report += `• Sans pointage sortie: ${r.joursSansSortie}\n`;
    report += `• Anticipés: ${r.joursDepartAnticipe}\n\n`;

    report += `HEURES TRAVAILLÉES\n`;
    report += `──────────────────\n`;
    report += `• Total: ${r.totalHeuresTravail}h\n`;
    report += `• Moyenne/jour: ${r.moyenneHeuresJour}h\n\n`;

    report += `ÉVALUATION: ${this.getNiveauLabel(r.niveau)}\n`;
    report += `════════════════════\n`;
    report += `${r.conclusion}\n`;

    if (r.recommandations.length > 0) {
      report += `\nRECOMMANDATIONS:\n`;
      r.recommandations.forEach((rec, i) => {
        report += `${i + 1}. ${rec}\n`;
      });
    }

    report += `\n────────\n`;
    report += `Généré le ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`;

    return report;
  }

  // Obtenir le label du niveau
  getNiveauLabel(niveau: string): string {
    switch (niveau) {
      case 'tres_bon': return 'TRÈS BON';
      case 'bon': return 'BON';
      case 'insuffisant': return 'INSUFFISANT';
      case 'critique': return 'CRITIQUE';
      default: return 'NON ÉVALUÉ';
    }
  }

  // Formater date en français
  formatDateFr(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  // Ouvrir le dialogue d'envoi de rapport par SMS
  openSendReportDialog(): void {
    if (!this.employee?.telephone) {
      this.toastr.warning('Aucun numéro de téléphone enregistré pour cet employé');
      return;
    }

    if (!this.employee?.id) {
      this.toastr.error('Impossible d\'identifier l\'employé');
      return;
    }

    const report = this.getFormattedReport();
    const title = `Rapport de présence - ${this.employee?.prenom} ${this.employee?.nom}`;

    // Ouvrir le dialog d'envoi avec animation
    import('../../../_dialogs/sms-sending-dialog/sms-sending-dialog.component').then(module => {
      this.dialog.open(module.SmsSendingDialogComponent, {
        width: '480px',
        maxWidth: '95vw',
        disableClose: true,
        panelClass: 'sms-sending-dialog-panel',
        data: {
          employeeId: this.employee!.id,
          employeeName: `${this.employee?.prenom} ${this.employee?.nom}`,
          employeePhone: this.employee?.telephone,
          title: title,
          content: report
        }
      });
    });
  }

  // Copier le rapport dans le presse-papiers
  copyReportToClipboard(): void {
    const report = this.getFormattedReport();
    navigator.clipboard.writeText(report).then(() => {
      this.toastr.success('Rapport copié dans le presse-papiers');
    }).catch(() => {
      this.toastr.error('Erreur lors de la copie');
    });
  }

  // Imprimer le rapport des pointages - Version PDF améliorée
  printPointagesReport(): void {
    const r = this.pointagesReport;
    const emp = this.employee;

    // Créer le contenu HTML du rapport
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error('Impossible d\'ouvrir la fenêtre d\'impression');
      return;
    }

    const niveauColor = r.niveau === 'tres_bon' ? '#10b981' : r.niveau === 'bon' ? '#3b82f6' : r.niveau === 'insuffisant' ? '#f97316' : '#ef4444';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Rapport de Présence - ${emp?.prenom} ${emp?.nom}</title>
        <style>
          @page { size: A4; margin: 15mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #1e293b; line-height: 1.4; }
          .page { max-width: 210mm; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #1976d2, #1565c0); color: white; padding: 25px; border-radius: 8px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
          .header-left h1 { font-size: 20pt; margin-bottom: 5px; }
          .header-left p { opacity: 0.9; font-size: 10pt; }
          .header-right { text-align: right; }
          .header-right .date { font-size: 9pt; opacity: 0.8; }
          .employee-info { background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #1976d2; }
          .employee-info h2 { font-size: 16pt; color: #1976d2; margin-bottom: 10px; }
          .employee-info .details { display: flex; flex-wrap: wrap; gap: 20px; }
          .employee-info .detail { flex: 1; min-width: 150px; }
          .employee-info .detail label { font-size: 9pt; color: #64748b; display: block; }
          .employee-info .detail span { font-size: 11pt; font-weight: 600; color: #1e293b; }
          .section { margin-bottom: 20px; }
          .section-title { font-size: 12pt; font-weight: 700; color: #1976d2; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 15px; display: flex; align-items: center; gap: 8px; }
          .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
          .stat-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; text-align: center; }
          .stat-box.success { border-left: 4px solid #10b981; }
          .stat-box.warning { border-left: 4px solid #f97316; }
          .stat-box.danger { border-left: 4px solid #ef4444; }
          .stat-box.info { border-left: 4px solid #3b82f6; }
          .stat-box .value { font-size: 24pt; font-weight: 700; color: #1e293b; display: block; }
          .stat-box .label { font-size: 9pt; color: #64748b; }
          .stat-box .percent { font-size: 10pt; color: #10b981; font-weight: 600; }
          .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
          .detail-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; }
          .detail-box h4 { font-size: 11pt; color: #1976d2; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
          .detail-box table { width: 100%; font-size: 10pt; }
          .detail-box table td { padding: 6px 0; border-bottom: 1px solid #f1f5f9; }
          .detail-box table td:last-child { text-align: right; font-weight: 600; }
          .evaluation { background: ${niveauColor}15; border: 2px solid ${niveauColor}; border-radius: 8px; padding: 20px; margin-bottom: 20px; }
          .evaluation-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
          .evaluation-header h3 { font-size: 14pt; color: ${niveauColor}; }
          .evaluation-badge { background: ${niveauColor}; color: white; padding: 5px 15px; border-radius: 20px; font-size: 10pt; font-weight: 700; }
          .evaluation p { font-size: 11pt; color: #334155; margin-bottom: 10px; }
          .recommendations { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; border-radius: 0 8px 8px 0; }
          .recommendations h4 { color: #92400e; font-size: 11pt; margin-bottom: 10px; }
          .recommendations ul { margin-left: 20px; color: #78350f; }
          .recommendations li { margin-bottom: 5px; font-size: 10pt; }
          .footer { margin-top: 30px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 9pt; color: #94a3b8; }
          .bar-chart { margin: 15px 0; }
          .bar-row { display: flex; align-items: center; margin-bottom: 8px; }
          .bar-label { width: 120px; font-size: 10pt; color: #475569; }
          .bar-container { flex: 1; height: 20px; background: #e2e8f0; border-radius: 10px; overflow: hidden; }
          .bar-fill { height: 100%; border-radius: 10px; display: flex; align-items: center; justify-content: flex-end; padding-right: 8px; color: white; font-size: 9pt; font-weight: 600; }
          .bar-fill.green { background: linear-gradient(90deg, #10b981, #059669); }
          .bar-fill.blue { background: linear-gradient(90deg, #3b82f6, #1d4ed8); }
          .bar-fill.orange { background: linear-gradient(90deg, #f97316, #ea580c); }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="header">
            <div class="header-left">
              <h1>RAPPORT DE PRÉSENCE</h1>
              <p>Période: ${this.formatDateFr(r.periodeDebut)} au ${this.formatDateFr(r.periodeFin)}</p>
            </div>
            <div class="header-right">
              <div class="date">Généré le ${new Date().toLocaleDateString('fr-FR')}</div>
              <div class="date">${new Date().toLocaleTimeString('fr-FR')}</div>
            </div>
          </div>

          <div class="employee-info">
            <h2>${emp?.prenom} ${emp?.nom}</h2>
            <div class="details">
              <div class="detail"><label>Code employé</label><span>${emp?.code_employee}</span></div>
              <div class="detail"><label>Fonction</label><span>${emp?.fonction?.libelle || 'N/A'}</span></div>
              <div class="detail"><label>Département</label><span>${emp?.departement?.libelle || 'N/A'}</span></div>
              <div class="detail"><label>Téléphone</label><span>${emp?.telephone || 'N/A'}</span></div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">📊 Statistiques Générales</div>
            <div class="stats-grid">
              <div class="stat-box success">
                <span class="value">${r.joursPresent}</span>
                <span class="label">Jours présent</span>
                <span class="percent">${r.tauxPresence}%</span>
              </div>
              <div class="stat-box danger">
                <span class="value">${r.joursAbsent}</span>
                <span class="label">Jours absent</span>
              </div>
              <div class="stat-box info">
                <span class="value">${r.joursComplets}</span>
                <span class="label">Journées complètes</span>
                <span class="percent">${r.tauxJourneesCompletes}%</span>
              </div>
              <div class="stat-box warning">
                <span class="value">${r.joursRetard}</span>
                <span class="label">Jours avec retard</span>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">📈 Indicateurs de Performance</div>
            <div class="bar-chart">
              <div class="bar-row">
                <span class="bar-label">Taux présence</span>
                <div class="bar-container">
                  <div class="bar-fill ${r.tauxPresence >= 80 ? 'green' : r.tauxPresence >= 60 ? 'orange' : 'orange'}" style="width: ${r.tauxPresence}%">${r.tauxPresence}%</div>
                </div>
              </div>
              <div class="bar-row">
                <span class="bar-label">Ponctualité</span>
                <div class="bar-container">
                  <div class="bar-fill ${r.tauxPonctualite >= 80 ? 'green' : r.tauxPonctualite >= 60 ? 'orange' : 'orange'}" style="width: ${r.tauxPonctualite}%">${r.tauxPonctualite}%</div>
                </div>
              </div>
              <div class="bar-row">
                <span class="bar-label">Journées conformes</span>
                <div class="bar-container">
                  <div class="bar-fill blue" style="width: ${r.tauxJourneesCompletes}%">${r.tauxJourneesCompletes}%</div>
                </div>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="detail-grid">
              <div class="detail-box">
                <h4>⏰ Ponctualité & Retards</h4>
                <table>
                  <tr><td>Arrivées à l'heure</td><td>${r.joursPresent - r.joursRetard}</td></tr>
                  <tr><td>Retards</td><td>${r.joursRetard}</td></tr>
                  <tr><td>Cumul retards</td><td>${Math.floor(r.totalRetardMinutes / 60)}h${(r.totalRetardMinutes % 60).toString().padStart(2, '0')}</td></tr>
                  <tr><td>Taux ponctualité</td><td>${r.tauxPonctualite}%</td></tr>
                </table>
              </div>
              <div class="detail-box">
                <h4>☕ Gestion des Pauses</h4>
                <table>
                  <tr><td>Pauses enregistrées</td><td>${r.joursPresent - r.joursSansPause - r.joursPauseIncomplete}</td></tr>
                  <tr><td>Pauses non marquées</td><td>${r.joursSansPause}</td></tr>
                  <tr><td>Pauses incomplètes</td><td>${r.joursPauseIncomplete}</td></tr>
                  <tr><td>Moyenne pause/jour</td><td>${r.moyennePauseJour} min</td></tr>
                </table>
              </div>
              <div class="detail-box">
                <h4>🚪 Départs</h4>
                <table>
                  <tr><td>Sorties enregistrées</td><td>${r.joursPresent - r.joursSansSortie}</td></tr>
                  <tr><td>Sans pointage sortie</td><td>${r.joursSansSortie}</td></tr>
                  <tr><td>Départs anticipés</td><td>${r.joursDepartAnticipe}</td></tr>
                </table>
              </div>
              <div class="detail-box">
                <h4>⏱️ Heures Travaillées</h4>
                <table>
                  <tr><td>Total heures</td><td>${r.totalHeuresTravail}h</td></tr>
                  <tr><td>Moyenne/jour</td><td>${r.moyenneHeuresJour}h</td></tr>
                  <tr><td>Jours analysés</td><td>${r.totalJours}</td></tr>
                </table>
              </div>
            </div>
          </div>

          <div class="evaluation">
            <div class="evaluation-header">
              <h3>Évaluation Globale</h3>
              <span class="evaluation-badge">${this.getNiveauLabel(r.niveau)}</span>
            </div>
            <p>${r.conclusion}</p>
          </div>

          ${r.recommandations.length > 0 ? `
          <div class="recommendations">
            <h4>📋 Recommandations</h4>
            <ul>
              ${r.recommandations.map(rec => `<li>${rec}</li>`).join('')}
            </ul>
          </div>
          ` : ''}

          <div class="footer">
            <p>Document généré automatiquement par le système SGRH</p>
            <p>Ce rapport est confidentiel et destiné uniquement au service RH</p>
          </div>
        </div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 100);
          };
          window.onafterprint = function() { window.close(); };
        </script>
      </body>
      </html>
    `);

    printWindow.document.close();
  }
}
