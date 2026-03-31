import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { GoogleChartsModule, ChartType } from 'angular-google-charts';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

interface MenuSection {
  id: string;
  icon: string;
  label: string;
}

@Component({
  selector: 'app-fiche-employer',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    GoogleChartsModule
  ],
  templateUrl: './fiche-employer.component.html',
  styleUrls: ['./fiche-employer.component.scss']
})
export class FicheEmployerComponent implements OnInit {
  loading = true;
  employee: any = null;
  employeeId: number | null = null;
  activeSection = 'overview';
  mobileMenuOpen = false;

  userAuth: any = null;
  canAccess = false;

  pointages: any[] = [];
  conges: any[] = [];
  paies: any[] = [];
  contrats: any[] = [];
  missions: any[] = [];
  formations: any[] = [];
  sanctions: any[] = [];

  menuSections: MenuSection[] = [
    { id: 'overview', icon: 'dashboard', label: 'Apercu' },
    { id: 'info', icon: 'person', label: 'Informations' },
    { id: 'fiche-poste', icon: 'work', label: 'Fiche de Poste' },
    { id: 'contrat', icon: 'description', label: 'Contrat' },
    { id: 'pointages', icon: 'access_time', label: 'Presences' },
    { id: 'conges', icon: 'beach_access', label: 'Conges' },
    { id: 'paies', icon: 'payments', label: 'Salaires' },
    { id: 'missions', icon: 'flight_takeoff', label: 'Missions' },
    { id: 'formations', icon: 'school', label: 'Formations' },
    { id: 'sanctions', icon: 'gavel', label: 'Sanctions' }
  ];

  today = new Date();

  avatarDefault = 'assets/images/avatar-default.png';

  // Charts configuration
  lineChartType: ChartType = ChartType.LineChart;
  pieChartType: ChartType = ChartType.PieChart;
  barChartType: ChartType = ChartType.ColumnChart;
  areaChartType: ChartType = ChartType.AreaChart;

  // Chart data
  presenceEvolutionData: any[] = [];
  presenceDistributionData: any[] = [];
  weeklyPresenceData: any[] = [];
  monthlyTrendData: any[] = [];

  // Chart options
  lineChartOptions = {
    title: '',
    curveType: 'function',
    legend: { position: 'bottom' },
    hAxis: { title: 'Date', textStyle: { fontSize: 11 } },
    vAxis: { title: 'Heures', minValue: 0, gridlines: { color: '#f0f0f0' } },
    colors: ['#3b82f6', '#10b981'],
    chartArea: { width: '85%', height: '65%' },
    backgroundColor: 'transparent',
    pointSize: 5,
    lineWidth: 3,
  };

  pieChartOptions = {
    title: '',
    pieHole: 0.4,
    legend: { position: 'right', textStyle: { fontSize: 12 } },
    colors: ['#10b981', '#ef4444', '#f59e0b', '#6366f1'],
    chartArea: { width: '90%', height: '85%' },
    backgroundColor: 'transparent',
    pieSliceTextStyle: { fontSize: 12 },
  };

  barChartOptions = {
    title: '',
    legend: { position: 'none' },
    hAxis: { title: '', textStyle: { fontSize: 10 } },
    vAxis: { title: 'Pointages', minValue: 0, gridlines: { color: '#f0f0f0' } },
    colors: ['#3b82f6'],
    chartArea: { width: '85%', height: '65%' },
    backgroundColor: 'transparent',
    bar: { groupWidth: '60%' },
  };

  areaChartOptions = {
    title: '',
    legend: { position: 'bottom' },
    hAxis: { title: 'Mois', textStyle: { fontSize: 11 } },
    vAxis: { title: 'Heures travaillees', minValue: 0, gridlines: { color: '#f0f0f0' } },
    colors: ['#6366f1', '#10b981'],
    chartArea: { width: '85%', height: '60%' },
    backgroundColor: 'transparent',
    isStacked: false,
    areaOpacity: 0.3,
  };

  // Stats calculations
  presenceStats = {
    totalDays: 0,
    presentDays: 0,
    absentDays: 0,
    lateDays: 0,
    averageHours: 0,
    totalHours: 0,
    presenceRate: 0
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private service: PublicServiceService
  ) {}

  ngOnInit(): void {
    this.checkAccess();
  }

  checkAccess(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.userAuth = res.data;
        const serviceName = (this.userAuth?.services?.[0]?.libelle ?? '').toUpperCase().trim();
        this.canAccess = ['DG', 'DGA', 'DIRECTION GENERALE', 'DIRECTEUR GENERAL'].includes(serviceName)
          || serviceName.startsWith('DG')
          || serviceName.includes('DIRECTION GENERAL');

        if (!this.canAccess) {
          this.loading = false;
          return;
        }

        this.route.params.subscribe(params => {
          this.employeeId = +params['id'];
          if (this.employeeId) {
            this.loadEmployeeData();
          } else {
            this.loading = false;
          }
        });
      },
      error: () => {
        this.loading = false;
        this.canAccess = false;
      }
    });
  }

  loadEmployeeData(): void {
    this.loading = true;
    this.service.getOne('rh', `employees/${this.employeeId}`).subscribe({
      next: (res: any) => {
        this.employee = res.data;
        this.loadRelatedData();
      },
      error: () => {
        this.loading = false;
        this.employee = null;
      }
    });
  }

  loadRelatedData(): void {
    this.service.getall('rh', `pointages/employee/${this.employeeId}`).subscribe({
      next: (res: any) => {
        this.pointages = res.data || [];
        this.generateChartsData();
      },
      error: () => this.pointages = []
    });

    this.service.getall('rh', `holidays/employee/${this.employeeId}`).subscribe({
      next: (res: any) => this.conges = res.data || [],
      error: () => this.conges = []
    });

    this.service.getall('rh', `paies/employee/${this.employeeId}`).subscribe({
      next: (res: any) => this.paies = res.data || [],
      error: () => this.paies = []
    });

    this.service.getall('rh', `contrats/employee/${this.employeeId}`).subscribe({
      next: (res: any) => this.contrats = res.data || [],
      error: () => this.contrats = []
    });

    this.service.getall('rh', `missions/employee/${this.employeeId}`).subscribe({
      next: (res: any) => this.missions = res.data || [],
      error: () => this.missions = []
    });

    this.service.getall('rh', `formations/employee/${this.employeeId}`).subscribe({
      next: (res: any) => this.formations = res.data || [],
      error: () => this.formations = []
    });

    this.service.getall('rh', `sanctions/employee/${this.employeeId}`).subscribe({
      next: (res: any) => {
        this.sanctions = res.data || [];
        this.loading = false;
      },
      error: () => {
        this.sanctions = [];
        this.loading = false;
      }
    });
  }

  setSection(sectionId: string): void {
    this.activeSection = sectionId;
    this.mobileMenuOpen = false;
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  goBack(): void {
    this.router.navigate(['/portail-admin/recherche-employer']);
  }

  getAnciennete(): { years: number; months: number } {
    if (!this.employee?.date_embauche) return { years: 0, months: 0 };
    const start = new Date(this.employee.date_embauche);
    const now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    if (months < 0) {
      years--;
      months += 12;
    }
    return { years, months };
  }

  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('approuv') || s.includes('valid') || s.includes('accept') || s === 'actif') return 'success';
    if (s.includes('attente') || s.includes('pending') || s.includes('en cours')) return 'warning';
    if (s.includes('rejet') || s.includes('refus') || s.includes('annul')) return 'danger';
    return '';
  }

  getBadgeCount(sectionId: string): number {
    switch (sectionId) {
      case 'pointages': return this.pointages.length;
      case 'conges': return this.conges.length;
      case 'paies': return this.paies.length;
      case 'missions': return this.missions.length;
      case 'formations': return this.formations.length;
      case 'sanctions': return this.sanctions.length;
      default: return 0;
    }
  }

  formatDateLong(date: string): string {
    if (!date) return 'N/A';
    const d = new Date(date);
    const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
    return d.toLocaleDateString('fr-FR', options);
  }

  getContractDuration(): string {
    if (!this.employee?.contrat?.date_debut || !this.employee?.contrat?.date_fin) return 'N/A';
    const start = new Date(this.employee.contrat.date_debut);
    const end = new Date(this.employee.contrat.date_fin);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const months = Math.floor(diffDays / 30);
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (years > 0) {
      return remainingMonths > 0 ? `${years} an(s) et ${remainingMonths} mois` : `${years} an(s)`;
    }
    return `${months} mois`;
  }

  getContractTypeLabel(): string {
    const type = this.employee?.contrat?.status_emplois?.libelle || '';
    if (type.toUpperCase().includes('CDI')) return 'Contrat a Duree Indeterminee (CDI)';
    if (type.toUpperCase().includes('CDD')) return 'Contrat a Duree Determinee (CDD)';
    if (type.toUpperCase().includes('STAGE')) return 'Contrat de Stage';
    if (type.toUpperCase().includes('INTERIM')) return 'Contrat Interimaire';
    return type || 'Contrat de Travail';
  }

  printContract(): void {
    window.print();
  }

  // Generate charts data from pointages
  generateChartsData(): void {
    if (!this.pointages || this.pointages.length === 0) return;

    // Calculate stats
    this.calculatePresenceStats();

    // Generate presence distribution (pie chart)
    this.generatePresenceDistribution();

    // Generate evolution line chart (last 30 days)
    this.generateEvolutionChart();

    // Generate weekly bar chart
    this.generateWeeklyChart();

    // Generate monthly trend
    this.generateMonthlyTrend();
  }

  calculatePresenceStats(): void {
    const totalDays = this.pointages.length;
    let presentDays = 0;
    let lateDays = 0;
    let totalMinutes = 0;

    this.pointages.forEach(p => {
      if (p.heure_entree) {
        presentDays++;
        // Check if late (after 8:30)
        const entree = p.heure_entree?.split(':');
        if (entree && entree.length >= 2) {
          const hour = parseInt(entree[0]);
          const minute = parseInt(entree[1]);
          if (hour > 8 || (hour === 8 && minute > 30)) {
            lateDays++;
          }
        }

        // Calculate worked hours
        if (p.heure_entree && p.heure_sortie) {
          const [eh, em] = p.heure_entree.split(':').map(Number);
          const [sh, sm] = p.heure_sortie.split(':').map(Number);
          const workedMins = (sh * 60 + sm) - (eh * 60 + em);
          if (workedMins > 0) totalMinutes += workedMins;
        }
      }
    });

    this.presenceStats = {
      totalDays,
      presentDays,
      absentDays: totalDays - presentDays,
      lateDays,
      totalHours: Math.round(totalMinutes / 60),
      averageHours: presentDays > 0 ? Math.round((totalMinutes / presentDays) / 60 * 10) / 10 : 0,
      presenceRate: totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0
    };
  }

  generatePresenceDistribution(): void {
    const present = this.presenceStats.presentDays - this.presenceStats.lateDays;
    const late = this.presenceStats.lateDays;
    const absent = this.presenceStats.absentDays;

    this.presenceDistributionData = [
      ['Ponctuel', present > 0 ? present : 0],
      ['En retard', late > 0 ? late : 0],
      ['Absent', absent > 0 ? absent : 0]
    ];
  }

  generateEvolutionChart(): void {
    // Sort by date and take last 30
    const sorted = [...this.pointages]
      .filter(p => p.date_pointage)
      .sort((a, b) => new Date(a.date_pointage).getTime() - new Date(b.date_pointage).getTime())
      .slice(-30);

    this.presenceEvolutionData = sorted.map(p => {
      const date = new Date(p.date_pointage);
      const dateStr = `${date.getDate()}/${date.getMonth() + 1}`;

      let hoursWorked = 0;
      if (p.heure_entree && p.heure_sortie) {
        const [eh, em] = p.heure_entree.split(':').map(Number);
        const [sh, sm] = p.heure_sortie.split(':').map(Number);
        hoursWorked = Math.round(((sh * 60 + sm) - (eh * 60 + em)) / 60 * 10) / 10;
      }

      return [dateStr, hoursWorked > 0 ? hoursWorked : 0, 8]; // 8h as target
    });
  }

  generateWeeklyChart(): void {
    const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const dayCounts = [0, 0, 0, 0, 0, 0, 0];

    this.pointages.forEach(p => {
      if (p.date_pointage && p.heure_entree) {
        const day = new Date(p.date_pointage).getDay();
        const idx = day === 0 ? 6 : day - 1; // Convert to Mon=0, Sun=6
        dayCounts[idx]++;
      }
    });

    this.weeklyPresenceData = days.map((day, idx) => [day, dayCounts[idx]]);
  }

  generateMonthlyTrend(): void {
    const monthlyData: { [key: string]: { hours: number; count: number } } = {};

    this.pointages.forEach(p => {
      if (p.date_pointage) {
        const date = new Date(p.date_pointage);
        const key = `${date.getMonth() + 1}/${date.getFullYear()}`;

        if (!monthlyData[key]) {
          monthlyData[key] = { hours: 0, count: 0 };
        }

        if (p.heure_entree && p.heure_sortie) {
          const [eh, em] = p.heure_entree.split(':').map(Number);
          const [sh, sm] = p.heure_sortie.split(':').map(Number);
          const mins = (sh * 60 + sm) - (eh * 60 + em);
          if (mins > 0) monthlyData[key].hours += mins / 60;
        }
        monthlyData[key].count++;
      }
    });

    // Convert to array and sort
    const months = Object.keys(monthlyData).sort((a, b) => {
      const [ma, ya] = a.split('/').map(Number);
      const [mb, yb] = b.split('/').map(Number);
      return ya * 12 + ma - (yb * 12 + mb);
    }).slice(-12);

    this.monthlyTrendData = months.map(m => {
      const data = monthlyData[m];
      return [m, Math.round(data.hours), data.count * 8]; // Actual vs Expected (8h/day)
    });
  }
}
