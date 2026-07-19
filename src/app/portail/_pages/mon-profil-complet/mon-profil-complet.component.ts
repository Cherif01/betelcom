import { Component, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';

interface MenuSection {
  id: string;
  icon: string;
  label: string;
  badge?: number;
}

@Component({
  selector: 'app-mon-profil-complet',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule
  ],
  templateUrl: './mon-profil-complet.component.html',
  styleUrls: ['./mon-profil-complet.component.scss']
})
export class MonProfilCompletComponent implements OnInit {
  loading = true;
  employee: any = null;
  userAuth: any = null;
  activeSection = 'overview';
  mobileMenuOpen = false;
  avatarSvg = '';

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

  // Colonnes pour les tableaux
  pointagesColumns = ['date', 'heure_entree', 'debut_pause', 'fin_pause', 'heure_sortie', 'statut'];
  congesColumns = ['type', 'date_debut', 'date_fin', 'jours', 'statut'];
  sanctionsColumns = ['type', 'motif', 'date_debut', 'date_fin', 'statut'];
  commissionsColumns = ['date', 'heure_depart', 'heure_retour', 'motif', 'statut'];
  contratsColumns = ['type', 'date_debut', 'date_fin', 'salaire_base', 'statut'];
  paiesColumns = ['periode', 'salaire_base', 'net', 'statut'];
  formationsColumns = ['titre', 'date_debut', 'date_fin', 'statut'];
  missionsColumns = ['titre', 'destination', 'date_debut', 'date_fin', 'statut'];

  // Paginators
  @ViewChild('pointagesPaginator') pointagesPaginator!: MatPaginator;
  @ViewChild('congesPaginator') congesPaginator!: MatPaginator;
  @ViewChild('paiesPaginator') paiesPaginator!: MatPaginator;

  // Filtres par date
  filterPointages = { dateDebut: '', dateFin: '' };
  filterConges = { dateDebut: '', dateFin: '' };
  filterSanctions = { dateDebut: '', dateFin: '' };
  filterMissions = { dateDebut: '', dateFin: '' };
  filterCommissions = { dateDebut: '', dateFin: '' };
  filterPaies = { dateDebut: '', dateFin: '' };
  filterContrats = { dateDebut: '', dateFin: '' };
  filterFormations = { dateDebut: '', dateFin: '' };

  // Etat de chargement par onglet
  tabsLoaded: { [key: string]: boolean } = {};
  tabsLoading: { [key: string]: boolean } = {};

  // Stats rapides
  stats = {
    totalPointages: 0,
    joursPresent: 0,
    joursAbsent: 0,
    totalConges: 0,
    totalSanctions: 0,
    totalMissions: 0,
    totalFormations: 0,
    totalPaies: 0
  };

  menuSections: MenuSection[] = [
    { id: 'overview', icon: 'dashboard', label: 'Vue d\'ensemble' },
    { id: 'info', icon: 'person', label: 'Fiche Employé' },
    { id: 'contrat', icon: 'assignment', label: 'Contrat Actuel' },
    { id: 'pointages', icon: 'access_time', label: 'Pointages' },
    { id: 'contrats', icon: 'history', label: 'Historique Contrats' },
    { id: 'conges', icon: 'beach_access', label: 'Congés' },
    { id: 'sanctions', icon: 'gavel', label: 'Sanctions' },
    { id: 'missions', icon: 'flight_takeoff', label: 'Missions' },
    { id: 'formations', icon: 'school', label: 'Formations' },
    { id: 'commissions', icon: 'directions_walk', label: 'Commissions' },
    { id: 'paies', icon: 'payments', label: 'Salaires' }
  ];

  constructor(
    private router: Router,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.initDefaultDates();
    this.loadUserProfile();
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      if (this.pointagesPaginator) this.pointagesDataSource.paginator = this.pointagesPaginator;
      if (this.congesPaginator) this.congesDataSource.paginator = this.congesPaginator;
      if (this.paiesPaginator) this.paiesDataSource.paginator = this.paiesPaginator;
    }, 500);
  }

  initDefaultDates(): void {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const formatDate = (date: Date): string => date.toISOString().slice(0, 10);
    const dateDebut = formatDate(firstDayOfMonth);
    const dateFin = formatDate(today);

    this.filterPointages = { dateDebut, dateFin };
    this.filterConges = { dateDebut, dateFin };
    this.filterSanctions = { dateDebut, dateFin };
    this.filterMissions = { dateDebut, dateFin };
    this.filterCommissions = { dateDebut, dateFin };
    this.filterPaies = { dateDebut, dateFin };
    this.filterContrats = { dateDebut, dateFin };
    this.filterFormations = { dateDebut, dateFin };
  }

  loadUserProfile(): void {
    this.service.getOne('auth', 'users/auth', false, false).subscribe({
      next: (res: any) => {
        this.userAuth = res.data || res;
        // Chercher l'employé dans la liste des employés par email
        this.findEmployeeByEmail();
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  // Rechercher l'employé correspondant dans la liste par email
  findEmployeeByEmail(): void {
    const userEmail = this.userAuth?.email?.toLowerCase().trim();
    if (!userEmail) {
      this.loading = false;
      return;
    }

    this.service.getall('rh', 'employees', true, null, true).subscribe({
      next: (res: any) => {
        const employees = res.data || res || [];
        // Chercher l'employé dont l'email correspond
        const foundEmployee = employees.find((emp: any) =>
          emp.email?.toLowerCase().trim() === userEmail
        );

        if (foundEmployee) {
          this.loadEmployeeData(foundEmployee.id);
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  loadEmployeeData(employeeId: number): void {
    this.service.getInURL('rh', 'employees', employeeId).subscribe({
      next: (res: any) => {
        this.employee = res.data;
        this.avatarSvg = this.generateAvatarSvg(this.employee?.prenom, this.employee?.nom);
        this.loading = false;

        // Charger les données de l'onglet par défaut
        if (this.employee?.code_employee) {
          this.loadSectionData(this.activeSection);
        }
      },
      error: () => {
        this.loading = false;
        this.toastr.error('Erreur lors du chargement du profil');
      }
    });
  }

  setSection(sectionId: string): void {
    this.activeSection = sectionId;
    this.mobileMenuOpen = false;
    this.loadSectionData(sectionId);
  }

  loadSectionData(section: string): void {
    if (!this.employee?.code_employee) return;
    if (this.tabsLoaded[section]) return;

    switch (section) {
      case 'pointages':
        this.loadPointages();
        break;
      case 'conges':
        this.loadConges();
        break;
      case 'sanctions':
        this.loadSanctions();
        break;
      case 'missions':
        this.loadMissions();
        break;
      case 'formations':
        this.loadFormations();
        break;
      case 'commissions':
        this.loadCommissions();
        break;
      case 'paies':
        this.loadPaies();
        break;
      case 'contrats':
        this.loadContrats();
        break;
    }
  }

  // ==================== CHARGEMENT DES DONNÉES ====================

  loadPointages(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterPointages.dateDebut) params.date_debut = this.filterPointages.dateDebut;
    if (this.filterPointages.dateFin) params.date_fin = this.filterPointages.dateFin;

    this.tabsLoading['pointages'] = true;
    this.service.getWithParams('rh', 'pointages', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.pointagesDataSource.data = data;
        this.stats.totalPointages = data.length;
        this.stats.joursPresent = data.filter((p: any) => p.heure_entree).length;
        this.stats.joursAbsent = data.filter((p: any) => !p.heure_entree).length;
        this.tabsLoaded['pointages'] = true;
        this.tabsLoading['pointages'] = false;
        setTimeout(() => {
          if (this.pointagesPaginator) this.pointagesDataSource.paginator = this.pointagesPaginator;
        });
      },
      error: () => {
        this.tabsLoading['pointages'] = false;
      }
    });
  }

  loadConges(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterConges.dateDebut) params.date_debut = this.filterConges.dateDebut;
    if (this.filterConges.dateFin) params.date_fin = this.filterConges.dateFin;

    this.tabsLoading['conges'] = true;
    this.service.getWithParams('rh', 'holidays', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.congesDataSource.data = data;
        this.stats.totalConges = data.length;
        this.tabsLoaded['conges'] = true;
        this.tabsLoading['conges'] = false;
      },
      error: () => {
        this.tabsLoading['conges'] = false;
      }
    });
  }

  loadSanctions(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterSanctions.dateDebut) params.date_debut = this.filterSanctions.dateDebut;
    if (this.filterSanctions.dateFin) params.date_fin = this.filterSanctions.dateFin;

    this.tabsLoading['sanctions'] = true;
    this.service.getWithParams('rh', 'sanctions', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.sanctionsDataSource.data = data;
        this.stats.totalSanctions = data.length;
        this.tabsLoaded['sanctions'] = true;
        this.tabsLoading['sanctions'] = false;
      },
      error: () => {
        this.tabsLoading['sanctions'] = false;
      }
    });
  }

  loadMissions(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterMissions.dateDebut) params.date_debut = this.filterMissions.dateDebut;
    if (this.filterMissions.dateFin) params.date_fin = this.filterMissions.dateFin;

    this.tabsLoading['missions'] = true;
    this.service.getWithParams('rh', 'missions', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.missionsDataSource.data = data;
        this.stats.totalMissions = data.length;
        this.tabsLoaded['missions'] = true;
        this.tabsLoading['missions'] = false;
      },
      error: () => {
        this.tabsLoading['missions'] = false;
      }
    });
  }

  loadFormations(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterFormations.dateDebut) params.date_debut = this.filterFormations.dateDebut;
    if (this.filterFormations.dateFin) params.date_fin = this.filterFormations.dateFin;

    this.tabsLoading['formations'] = true;
    this.service.getWithParams('rh', 'formations', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.formationsDataSource.data = data;
        this.stats.totalFormations = data.length;
        this.tabsLoaded['formations'] = true;
        this.tabsLoading['formations'] = false;
      },
      error: () => {
        this.tabsLoading['formations'] = false;
      }
    });
  }

  loadCommissions(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterCommissions.dateDebut) params.date_debut = this.filterCommissions.dateDebut;
    if (this.filterCommissions.dateFin) params.date_fin = this.filterCommissions.dateFin;

    this.tabsLoading['commissions'] = true;
    this.service.getWithParams('rh', 'commissions', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.commissionsDataSource.data = data;
        this.tabsLoaded['commissions'] = true;
        this.tabsLoading['commissions'] = false;
      },
      error: () => {
        this.tabsLoading['commissions'] = false;
      }
    });
  }

  loadPaies(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterPaies.dateDebut) params.date_debut = this.filterPaies.dateDebut;
    if (this.filterPaies.dateFin) params.date_fin = this.filterPaies.dateFin;

    this.tabsLoading['paies'] = true;
    this.service.getWithParams('rh', 'pay-slips', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.paiesDataSource.data = data;
        this.stats.totalPaies = data.length;
        this.tabsLoaded['paies'] = true;
        this.tabsLoading['paies'] = false;
      },
      error: () => {
        this.tabsLoading['paies'] = false;
      }
    });
  }

  loadContrats(): void {
    const params: any = { code_employee: this.employee.code_employee };
    if (this.filterContrats.dateDebut) params.date_debut = this.filterContrats.dateDebut;
    if (this.filterContrats.dateFin) params.date_fin = this.filterContrats.dateFin;

    this.tabsLoading['contrats'] = true;
    this.service.getWithParams('rh', 'employees-contrats', params, true, false).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.contratsDataSource.data = data;
        this.tabsLoaded['contrats'] = true;
        this.tabsLoading['contrats'] = false;
      },
      error: () => {
        this.tabsLoading['contrats'] = false;
      }
    });
  }

  // ==================== FILTRES ====================

  applyPointagesFilter(): void {
    this.tabsLoaded['pointages'] = false;
    this.loadPointages();
  }

  resetPointagesFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['pointages'] = false;
    this.loadPointages();
  }

  applyCongesFilter(): void {
    this.tabsLoaded['conges'] = false;
    this.loadConges();
  }

  resetCongesFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['conges'] = false;
    this.loadConges();
  }

  applySanctionsFilter(): void {
    this.tabsLoaded['sanctions'] = false;
    this.loadSanctions();
  }

  resetSanctionsFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['sanctions'] = false;
    this.loadSanctions();
  }

  applyMissionsFilter(): void {
    this.tabsLoaded['missions'] = false;
    this.loadMissions();
  }

  resetMissionsFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['missions'] = false;
    this.loadMissions();
  }

  applyFormationsFilter(): void {
    this.tabsLoaded['formations'] = false;
    this.loadFormations();
  }

  resetFormationsFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['formations'] = false;
    this.loadFormations();
  }

  applyCommissionsFilter(): void {
    this.tabsLoaded['commissions'] = false;
    this.loadCommissions();
  }

  resetCommissionsFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['commissions'] = false;
    this.loadCommissions();
  }

  applyPaiesFilter(): void {
    this.tabsLoaded['paies'] = false;
    this.loadPaies();
  }

  resetPaiesFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['paies'] = false;
    this.loadPaies();
  }

  applyContratsFilter(): void {
    this.tabsLoaded['contrats'] = false;
    this.loadContrats();
  }

  resetContratsFilter(): void {
    this.initDefaultDates();
    this.tabsLoaded['contrats'] = false;
    this.loadContrats();
  }

  // ==================== UTILITAIRES ====================

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  goBack(): void {
    this.router.navigate(['/portail-admin/dashboard']);
  }

  getAncienneteAnnees(): number {
    if (!this.employee?.date_embauche) return 0;
    const start = new Date(this.employee.date_embauche);
    const now = new Date();
    return Math.floor((now.getTime() - start.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
  }

  getAncienneteMois(): number {
    if (!this.employee?.date_embauche) return 0;
    const start = new Date(this.employee.date_embauche);
    const now = new Date();
    let months = (now.getFullYear() - start.getFullYear()) * 12;
    months += now.getMonth() - start.getMonth();
    return months % 12;
  }

  getPrimeAnciennete(): number {
    const annees = this.getAncienneteAnnees();
    if (annees < 2) return 0;
    const salaireBase = this.employee?.contrat?.salaire_base || 0;
    return Math.floor(salaireBase * (annees * 2) / 100);
  }

  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('approuv') || s.includes('valid') || s.includes('accept') || s === 'actif' || s === 'en service') return 'success';
    if (s.includes('attente') || s.includes('pending') || s.includes('en cours')) return 'warning';
    if (s.includes('rejet') || s.includes('refus') || s.includes('annul')) return 'danger';
    return '';
  }

  getPointageStatus(p: any): string {
    if (!p.heure_entree) return 'Absent';
    if (p.heure_sortie) return 'Complet';
    return 'En cours';
  }

  getPointageStatusClass(p: any): string {
    if (!p.heure_entree) return 'danger';
    if (p.heure_sortie) return 'success';
    return 'warning';
  }

  formatHeure(heure: string): string {
    if (!heure) return '--:--';
    return heure.substring(0, 5);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '-';
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return '-';
    }
  }

  getBadgeCount(sectionId: string): number {
    switch (sectionId) {
      case 'pointages': return this.pointagesDataSource.data.length;
      case 'conges': return this.congesDataSource.data.length;
      case 'paies': return this.paiesDataSource.data.length;
      case 'missions': return this.missionsDataSource.data.length;
      case 'formations': return this.formationsDataSource.data.length;
      case 'sanctions': return this.sanctionsDataSource.data.length;
      case 'commissions': return this.commissionsDataSource.data.length;
      case 'contrats': return this.contratsDataSource.data.length;
      default: return 0;
    }
  }

  generateAvatarSvg(prenom: string, nom: string): string {
    const initials = `${(prenom || '').charAt(0)}${(nom || '').charAt(0)}`.toUpperCase() || '?';
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
    const color = colors[Math.abs((prenom || '').charCodeAt(0) + (nom || '').charCodeAt(0)) % colors.length];
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="${color}" width="100" height="100" rx="12"/><text x="50" y="55" text-anchor="middle" fill="white" font-size="36" font-family="Arial" font-weight="bold">${initials}</text></svg>`)}`;
  }
}
