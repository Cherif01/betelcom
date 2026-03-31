import { Component, OnInit, OnDestroy } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { AppSettingsService } from '../../../shared/services/settings/app-settings.service';
import { ToastrService } from 'ngx-toastr';
import { GoogleChartsModule, ChartType } from 'angular-google-charts';
import { interval, Subscription, forkJoin } from 'rxjs';
import printJS from 'print-js';

interface DailyStats {
  totalEmployees: number;
  presents: number;
  absents: number;
  enPause: number;
  enCours: number;
  termines: number;
  tauxPresence: number;
  retards: number;
}

interface LeaveStats {
  pending: number;
  approved: number;
  rejected: number;
  enCours: number;
  total: number;
}

interface QuickStat {
  icon: string;
  label: string;
  value: number | string;
  color: string;
  trend?: string;
  trendValue?: number;
  suffix?: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [SHARED_IMPORTS, GoogleChartsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent implements OnInit, OnDestroy {
  // Date
  currentDate = new Date();
  greeting = '';

  // Connected User Info
  currentUser: any = {};
  userPointage: any = null;
  workingTime = '00:00:00';
  workingTimeInterval: any;

  // Welcome Alert
  showWelcomeAlert = false;
  welcomeAlertDismissed = false;
  appVersion = '2.0.0';
  appChanges = [
    { icon: 'dashboard', title: 'Nouveau Dashboard', description: 'Interface entièrement repensée avec des statistiques en temps réel' },
    { icon: 'timer', title: 'Temps de Travail', description: 'Suivi en direct de votre temps de travail avec compteur' },
    { icon: 'analytics', title: 'Graphiques Améliorés', description: 'Nouveaux graphiques interactifs pour une meilleure visualisation' },
    { icon: 'print', title: 'Export PDF', description: 'Exportation du tableau de bord en format paysage' },
    { icon: 'notifications', title: 'Alertes Intelligentes', description: 'Notifications personnalisées pour les événements importants' },
    { icon: 'speed', title: 'Performance', description: 'Application optimisée pour une expérience plus fluide' },
  ];

  // Developer Info
  showDevInfo = false;
  developerInfo = {
    name: 'SPA Technology',
    lead: 'Équipe de développement SGRH',
    version: '2.0.0',
    lastUpdate: new Date().toLocaleDateString('fr-FR'),
    contact: 'support@spa-technology.com',
    website: 'www.spa-technology.com',
    features: [
      'Gestion des Ressources Humaines',
      'Suivi des Présences et Pointages',
      'Gestion des Congés et Permissions',
      'Paie et Bulletins de Salaire',
      'Formations et Développement',
      'Rapports et Statistiques'
    ]
  };

  // End of Day Alert
  showEndOfDayAlert = false;
  workEndTime = '17:30';
  private endOfDayCheckInterval: any;

  // Loading states
  isLoading = true;
  isLoadingStats = true;

  // Chart types
  pieChartType = ChartType.PieChart;
  barChartType = ChartType.BarChart;
  columnChartType = ChartType.ColumnChart;
  lineChartType = ChartType.LineChart;

  // Daily Stats
  dailyStats: DailyStats = {
    totalEmployees: 0,
    presents: 0,
    absents: 0,
    enPause: 0,
    enCours: 0,
    termines: 0,
    tauxPresence: 0,
    retards: 0,
  };

  // Leave Stats
  leaveStats: LeaveStats = {
    pending: 0,
    approved: 0,
    rejected: 0,
    enCours: 0,
    total: 0,
  };

  // Quick Stats
  quickStats: QuickStat[] = [];

  // Data Arrays
  employees: any[] = [];
  todayPresences: any[] = [];
  recentLeaves: any[] = [];
  todayCommissions: any[] = [];
  activeSanctions: any[] = [];
  departments: any[] = [];
  recentActivities: any[] = [];

  // Chart Data
  presenceChartData: any[] = [];
  presenceChartColumns = ['Statut', 'Nombre'];
  presenceChartOptions = {
    pieHole: 0.55,
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#10b981', '#ef4444', '#f59e0b', '#6366f1'],
    backgroundColor: 'transparent',
    chartArea: { width: '90%', height: '75%' },
    pieSliceTextStyle: { fontSize: 12, fontName: 'Inter', color: '#fff' },
    animation: { startup: true, duration: 800, easing: 'out' },
  };

  departmentChartData: any[] = [];
  departmentChartColumns = ['Département', 'Employés'];
  departmentChartOptions = {
    legend: { position: 'none' },
    colors: ['#6366f1'],
    backgroundColor: 'transparent',
    chartArea: { width: '75%', height: '80%' },
    hAxis: { textStyle: { fontSize: 10, color: '#64748b' }, gridlines: { color: '#f1f5f9' } },
    vAxis: { textStyle: { fontSize: 10, color: '#64748b' } },
    animation: { startup: true, duration: 800, easing: 'out' },
    bar: { groupWidth: '70%' },
  };

  leaveChartData: any[] = [];
  leaveChartColumns = ['Statut', 'Nombre'];
  leaveChartOptions = {
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#f59e0b', '#10b981', '#ef4444', '#6366f1'],
    backgroundColor: 'transparent',
    chartArea: { width: '90%', height: '75%' },
    pieSliceTextStyle: { fontSize: 12, fontName: 'Inter', color: '#fff' },
    animation: { startup: true, duration: 800, easing: 'out' },
  };

  attendanceTimelineData: any[] = [];
  attendanceTimelineColumns = ['Heure', 'Arrivées', 'Départs'];
  attendanceTimelineOptions = {
    legend: { position: 'top', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#10b981', '#ef4444'],
    backgroundColor: 'transparent',
    chartArea: { width: '85%', height: '70%' },
    curveType: 'function',
    pointSize: 6,
    lineWidth: 3,
    hAxis: { textStyle: { fontSize: 10, color: '#64748b' }, gridlines: { color: '#f1f5f9' } },
    vAxis: { textStyle: { fontSize: 10, color: '#64748b' }, gridlines: { color: '#f1f5f9' }, minValue: 0 },
    animation: { startup: true, duration: 800, easing: 'out' },
  };

  // Subscriptions
  private refreshSubscription!: Subscription;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private appSettings: AppSettingsService
  ) {}

  /**
   * Get default photo URL from settings
   */
  get defaultPhoto(): string {
    return this.appSettings.getDefaultPhotoUrl();
  }

  ngOnInit(): void {
    this.loadCurrentUser();
    this.loadAllData();
    this.checkWelcomeAlert();
    this.loadWorkTimeSettings();
    this.startEndOfDayCheck();

    // Auto-refresh based on settings (default 30 seconds)
    this.refreshSubscription = interval(this.appSettings.getRefreshInterval()).subscribe(() => {
      this.loadAllData(true);
    });
  }

  /**
   * Load work time settings
   */
  loadWorkTimeSettings(): void {
    this.workEndTime = this.appSettings.getWorkEndTime();
  }

  /**
   * Start checking for end of day
   */
  startEndOfDayCheck(): void {
    // Check every minute
    this.endOfDayCheckInterval = setInterval(() => {
      this.checkEndOfDay();
    }, 60000);
    // Initial check
    this.checkEndOfDay();
  }

  /**
   * Check if work day has ended
   */
  checkEndOfDay(): void {
    const now = new Date();
    const currentDay = now.getDay();

    // Only check on work days (Monday to Friday)
    if (currentDay < 1 || currentDay > 5) {
      this.showEndOfDayAlert = false;
      return;
    }

    const [endHour, endMin] = this.workEndTime.split(':').map(Number);
    const workEnd = new Date();
    workEnd.setHours(endHour, endMin, 0, 0);

    // Check if key was dismissed today
    const dismissKey = `sgrh_end_of_day_${now.toISOString().split('T')[0]}`;
    const dismissed = localStorage.getItem(dismissKey);

    if (now > workEnd && !dismissed) {
      this.showEndOfDayAlert = true;
    }
  }

  /**
   * Dismiss end of day alert for today
   */
  dismissEndOfDayAlert(): void {
    const now = new Date();
    const dismissKey = `sgrh_end_of_day_${now.toISOString().split('T')[0]}`;
    localStorage.setItem(dismissKey, 'true');
    this.showEndOfDayAlert = false;
  }

  /**
   * Check if welcome alert should be shown
   * Désactivé - ne plus afficher automatiquement
   */
  checkWelcomeAlert(): void {
    // Dialog désactivé - ne plus afficher automatiquement
    this.showWelcomeAlert = false;
  }

  /**
   * Dismiss the welcome alert
   */
  dismissWelcomeAlert(): void {
    const alertKey = `sgrh_welcome_alert_${this.appVersion}`;
    localStorage.setItem(alertKey, 'true');
    this.showWelcomeAlert = false;
    this.welcomeAlertDismissed = true;
  }

  /**
   * Toggle developer info panel
   */
  toggleDevInfo(): void {
    this.showDevInfo = !this.showDevInfo;
  }

  /**
   * Close developer info panel
   */
  closeDevInfo(): void {
    this.showDevInfo = false;
  }

  ngOnDestroy(): void {
    if (this.refreshSubscription) {
      this.refreshSubscription.unsubscribe();
    }
    if (this.workingTimeInterval) {
      clearInterval(this.workingTimeInterval);
    }
    if (this.endOfDayCheckInterval) {
      clearInterval(this.endOfDayCheckInterval);
    }
  }

  /**
   * Load current connected user info
   */
  loadCurrentUser(): void {
    if (localStorage.getItem('token')) {
      this.service.getall('auth', 'users/auth', true).subscribe({
        next: (res: any) => {
          this.currentUser = res.data || {};
          this.setGreeting();
          this.loadUserPointage();
        },
        error: () => {
          this.setGreeting();
        },
      });
    } else {
      this.setGreeting();
    }
  }

  /**
   * Load user's today pointage to calculate working time
   */
  loadUserPointage(): void {
    // Find user's pointage in today's presences
    const userId = this.currentUser.id;
    if (userId && this.todayPresences.length > 0) {
      this.userPointage = this.todayPresences.find(
        (p: any) => p.employee?.id === userId || p.user_id === userId
      );
      this.startWorkingTimeCounter();
    }
  }

  /**
   * Start working time counter based on user's arrival time
   */
  startWorkingTimeCounter(): void {
    if (this.workingTimeInterval) {
      clearInterval(this.workingTimeInterval);
    }

    const updateWorkingTime = () => {
      if (this.userPointage?.heure_entree) {
        const now = new Date();
        const [h, m, s] = this.userPointage.heure_entree.split(':').map(Number);
        const startTime = new Date();
        startTime.setHours(h, m, s || 0, 0);

        // If user has already left, calculate until departure
        if (this.userPointage.heure_sortie) {
          const [eh, em, es] = this.userPointage.heure_sortie.split(':').map(Number);
          now.setHours(eh, em, es || 0, 0);
        }

        // Subtract pause time if applicable
        let pauseMs = 0;
        if (this.userPointage.debut_pause) {
          const [ph, pm, ps] = this.userPointage.debut_pause.split(':').map(Number);
          const pauseStart = new Date();
          pauseStart.setHours(ph, pm, ps || 0, 0);

          if (this.userPointage.fin_pause) {
            const [fh, fm, fs] = this.userPointage.fin_pause.split(':').map(Number);
            const pauseEnd = new Date();
            pauseEnd.setHours(fh, fm, fs || 0, 0);
            pauseMs = pauseEnd.getTime() - pauseStart.getTime();
          } else {
            // Still on pause
            pauseMs = now.getTime() - pauseStart.getTime();
          }
        }

        let diffMs = now.getTime() - startTime.getTime() - pauseMs;
        if (diffMs < 0) diffMs = 0;

        const hours = Math.floor(diffMs / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

        this.workingTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      } else {
        this.workingTime = '00:00:00';
      }
    };

    updateWorkingTime();
    this.workingTimeInterval = setInterval(updateWorkingTime, 1000);
  }

  setGreeting(): void {
    const hour = new Date().getHours();
    let greetingText = '';
    if (hour < 12) {
      greetingText = 'Bonjour';
    } else if (hour < 18) {
      greetingText = 'Bon après-midi';
    } else {
      greetingText = 'Bonsoir';
    }

    // Add user name if available
    const userName = this.currentUser?.name || '';
    if (userName) {
      this.greeting = `${greetingText}, ${userName}`;
    } else {
      this.greeting = greetingText;
    }
  }

  /**
   * Get user's current work status
   */
  getUserWorkStatus(): { label: string; class: string; icon: string } {
    // If user is logged in (has token), they are online
    const isLoggedIn = !!localStorage.getItem('token');

    if (!this.userPointage) {
      // User is logged in but hasn't done attendance yet - show as online (green)
      return isLoggedIn
        ? { label: 'En ligne', class: 'success', icon: 'circle' }
        : { label: 'Non pointé', class: 'neutral', icon: 'remove_circle_outline' };
    }
    if (this.userPointage.heure_sortie) {
      return { label: 'Journée terminée', class: 'success', icon: 'check_circle' };
    }
    if (this.userPointage.debut_pause && !this.userPointage.fin_pause) {
      return { label: 'En pause', class: 'warning', icon: 'pause_circle' };
    }
    if (this.userPointage.heure_entree) {
      return { label: 'En travail', class: 'success', icon: 'work' };
    }
    return isLoggedIn
      ? { label: 'En ligne', class: 'success', icon: 'circle' }
      : { label: 'Non pointé', class: 'neutral', icon: 'remove_circle_outline' };
  }

  loadAllData(silent = false): void {
    if (!silent) {
      this.isLoading = true;
    }

    forkJoin({
      employees: this.service.getall('rh', 'employees', true),
      presences: this.service.getall('rh', 'pointages/today', true),
      holidays: this.service.getall('rh', 'holidays', true),
      commissions: this.service.getall('rh', 'commissions/today', true),
      sanctions: this.service.getall('rh', 'sanctions', true),
      departments: this.service.getall('settings', 'departements', true),
    }).subscribe({
      next: (results: any) => {
        this.employees = results.employees?.data || [];
        this.todayPresences = results.presences?.data || [];
        this.recentLeaves = results.holidays?.data || [];
        this.todayCommissions = results.commissions?.data || [];
        this.activeSanctions = results.sanctions?.data || [];
        this.departments = results.departments?.data || [];

        this.calculateDailyStats();
        this.calculateLeaveStats();
        this.buildQuickStats();
        this.buildChartData();
        this.buildRecentActivities();
        this.loadUserPointage();

        this.isLoading = false;
        this.isLoadingStats = false;

        if (!silent) {
          this.toastr.success('Données du tableau de bord chargées');
        }
      },
      error: (error) => {
        console.error('Error loading dashboard data:', error);
        this.isLoading = false;
        this.isLoadingStats = false;
        this.toastr.error('Erreur lors du chargement des données');
      },
    });
  }

  calculateDailyStats(): void {
    const total = this.todayPresences.length || this.employees.length;
    let presents = 0;
    let absents = 0;
    let enPause = 0;
    let enCours = 0;
    let termines = 0;
    let retards = 0;

    this.todayPresences.forEach((p: any) => {
      if (!p.heure_entree) {
        absents++;
      } else {
        presents++;
        if (p.heure_sortie) {
          termines++;
        } else if (p.debut_pause && !p.fin_pause) {
          enPause++;
        } else {
          enCours++;
        }

        // Check retards using app settings (work start time + tolerance)
        if (p.heure_entree && this.appSettings.isLate(p.heure_entree)) {
          retards++;
        }
      }
    });

    // If no presences data, consider all employees as absent
    if (this.todayPresences.length === 0 && this.employees.length > 0) {
      absents = this.employees.length;
    }

    this.dailyStats = {
      totalEmployees: this.employees.length,
      presents,
      absents: total > 0 ? total - presents : this.employees.length - presents,
      enPause,
      enCours,
      termines,
      tauxPresence: total > 0 ? Math.round((presents / total) * 100) : 0,
      retards,
    };
  }

  calculateLeaveStats(): void {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let enCours = 0;

    this.recentLeaves.forEach((leave: any) => {
      const status = leave.status_holiday?.toLowerCase() || leave.statut?.toLowerCase() || '';
      if (status.includes('attente') || status === 'pending') {
        pending++;
      } else if (status.includes('approuv') || status.includes('valid') || status === 'approved') {
        approved++;
      } else if (status.includes('rejet') || status.includes('refus') || status === 'rejected') {
        rejected++;
      } else if (status.includes('cours') || status === 'in_progress') {
        enCours++;
      }
    });

    this.leaveStats = {
      pending,
      approved,
      rejected,
      enCours,
      total: this.recentLeaves.length,
    };
  }

  buildQuickStats(): void {
    const todaySanctions = this.activeSanctions.filter((s: any) => {
      const date = new Date(s.created_at || s.date_sanction);
      const today = new Date();
      return date.toDateString() === today.toDateString();
    }).length;

    this.quickStats = [
      {
        icon: 'groups',
        label: 'Effectif Total',
        value: this.employees.length,
        color: 'primary',
      },
      {
        icon: 'check_circle',
        label: 'Présents',
        value: this.dailyStats.presents,
        color: 'success',
        suffix: `/${this.dailyStats.totalEmployees || this.employees.length}`,
      },
      {
        icon: 'cancel',
        label: 'Absents',
        value: this.dailyStats.absents,
        color: 'danger',
      },
      {
        icon: 'schedule',
        label: 'Retards',
        value: this.dailyStats.retards,
        color: 'warning',
      },
      {
        icon: 'work',
        label: 'En Travail',
        value: this.dailyStats.enCours,
        color: 'info',
      },
      {
        icon: 'pause_circle',
        label: 'En Pause',
        value: this.dailyStats.enPause,
        color: 'warning',
      },
      {
        icon: 'done_all',
        label: 'Terminés',
        value: this.dailyStats.termines,
        color: 'success',
      },
      {
        icon: 'beach_access',
        label: 'Congés en attente',
        value: this.leaveStats.pending,
        color: 'accent',
      },
      {
        icon: 'directions_walk',
        label: 'Commissions',
        value: this.todayCommissions.length,
        color: 'info',
      },
      {
        icon: 'gavel',
        label: 'Sanctions',
        value: todaySanctions,
        color: 'danger',
      },
    ];
  }

  buildChartData(): void {
    // Presence Pie Chart
    this.presenceChartData = [
      ['Présents', this.dailyStats.presents],
      ['Absents', this.dailyStats.absents],
      ['En pause', this.dailyStats.enPause],
      ['En cours', this.dailyStats.enCours],
    ];

    // Department Bar Chart
    const deptCounts = new Map<string, number>();
    this.employees.forEach((emp: any) => {
      const deptName = emp.departement?.libelle || emp.departements?.[0]?.libelle || 'Non affecté';
      deptCounts.set(deptName, (deptCounts.get(deptName) || 0) + 1);
    });
    this.departmentChartData = Array.from(deptCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    // Leave Status Chart
    this.leaveChartData = [
      ['En attente', this.leaveStats.pending],
      ['Approuvés', this.leaveStats.approved],
      ['Rejetés', this.leaveStats.rejected],
      ['En cours', this.leaveStats.enCours],
    ];

    // Attendance Timeline
    this.buildAttendanceTimeline();
  }

  buildAttendanceTimeline(): void {
    const hourlyArrivals = new Map<number, number>();
    const hourlyDepartures = new Map<number, number>();

    // Initialize hours 6-20
    for (let h = 6; h <= 20; h++) {
      hourlyArrivals.set(h, 0);
      hourlyDepartures.set(h, 0);
    }

    this.todayPresences.forEach((p: any) => {
      if (p.heure_entree) {
        const hour = parseInt(p.heure_entree.split(':')[0], 10);
        if (hour >= 6 && hour <= 20) {
          hourlyArrivals.set(hour, (hourlyArrivals.get(hour) || 0) + 1);
        }
      }
      if (p.heure_sortie) {
        const hour = parseInt(p.heure_sortie.split(':')[0], 10);
        if (hour >= 6 && hour <= 20) {
          hourlyDepartures.set(hour, (hourlyDepartures.get(hour) || 0) + 1);
        }
      }
    });

    this.attendanceTimelineData = [];
    for (let h = 6; h <= 20; h++) {
      this.attendanceTimelineData.push([
        `${h}h`,
        hourlyArrivals.get(h) || 0,
        hourlyDepartures.get(h) || 0,
      ]);
    }
  }

  buildRecentActivities(): void {
    const activities: any[] = [];

    // Add recent presences
    this.todayPresences.slice(0, 5).forEach((p: any) => {
      activities.push({
        type: 'presence',
        icon: 'login',
        title: `${p.employee?.prenom || ''} ${p.employee?.nom || ''}`.trim() || 'Employé',
        subtitle: p.heure_entree ? `Arrivée à ${p.heure_entree}` : 'Pointage enregistré',
        time: p.heure_entree || '--:--',
        color: 'success',
        photo: p.employee?.photo || this.defaultPhoto,
      });
    });

    // Add recent leaves
    this.recentLeaves.slice(0, 3).forEach((l: any) => {
      const status = l.status_holiday || l.statut || 'pending';
      activities.push({
        type: 'leave',
        icon: 'beach_access',
        title: `${l.employee?.prenom || ''} ${l.employee?.nom || ''}`.trim() || 'Employé',
        subtitle: `Congé ${l.type_holiday || l.type || 'annuel'}`,
        time: l.date_debut || '',
        color: status.includes('attente') ? 'warning' : status.includes('approuv') ? 'success' : 'info',
        photo: l.employee?.photo || this.defaultPhoto,
      });
    });

    // Add today's commissions
    this.todayCommissions.slice(0, 3).forEach((c: any) => {
      activities.push({
        type: 'commission',
        icon: 'directions_walk',
        title: `${c.employee?.prenom || ''} ${c.employee?.nom || ''}`.trim() || 'Employé',
        subtitle: c.motif || 'Commission de service',
        time: c.heure_sortie || '--:--',
        color: 'info',
        photo: c.employee?.photo || this.defaultPhoto,
      });
    });

    // Sort by time (most recent first) and take top 10
    this.recentActivities = activities.slice(0, 10);
  }

  refreshData(): void {
    this.loadAllData();
  }

  getStatutClass(status: string): string {
    const s = status?.toLowerCase() || '';
    if (s.includes('approuv') || s.includes('valid') || s === 'approved') return 'success';
    if (s.includes('rejet') || s.includes('refus') || s === 'rejected') return 'danger';
    if (s.includes('attente') || s === 'pending') return 'warning';
    if (s.includes('cours')) return 'info';
    return 'secondary';
  }

  getStatutLabel(status: string): string {
    const s = status?.toLowerCase() || '';
    if (s.includes('approuv') || s.includes('valid') || s === 'approved') return 'Approuvé';
    if (s.includes('rejet') || s.includes('refus') || s === 'rejected') return 'Rejeté';
    if (s.includes('attente') || s === 'pending') return 'En attente';
    if (s.includes('cours')) return 'En cours';
    return status || 'Inconnu';
  }

  formatTime(time: string): string {
    if (!time) return '--:--';
    return time.substring(0, 5);
  }

  formatDate(date: string): string {
    if (!date) return '-';
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  }

  // ============================================
  // PRINT / EXPORT DASHBOARD
  // ============================================
  exportDashboard(): void {
    const today = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    // Build stats cards HTML
    const statsCardsHtml = this.quickStats.map((stat, index) => `
      <div class="stat-card ${stat.color}" style="background: white; border-radius: 10px; padding: 15px; text-align: center; border-left: 4px solid ${this.getColorValue(stat.color)}; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
        <div style="font-size: 28px; font-weight: 800; color: ${this.getColorValue(stat.color)};">${stat.value}${stat.suffix || ''}</div>
        <div style="font-size: 11px; color: #64748b; margin-top: 4px; font-weight: 500;">${stat.label}</div>
      </div>
    `).join('');

    // Build presence table
    const presenceRows = this.todayPresences.slice(0, 20).map((p: any, index: number) => {
      const status = this.getPresenceStatus(p);
      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px 10px; font-size: 11px;">${index + 1}</td>
          <td style="padding: 8px 10px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <div style="width: 28px; height: 28px; border-radius: 50%; background: #6366f1; color: white; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 600;">
                ${(p.employee?.prenom?.charAt(0) || '') + (p.employee?.nom?.charAt(0) || '')}
              </div>
              <div>
                <div style="font-weight: 600; font-size: 11px; color: #1e293b;">${p.employee?.prenom || ''} ${p.employee?.nom || ''}</div>
                <div style="font-size: 9px; color: #64748b;">${p.employee?.code_employee || 'N/A'}</div>
              </div>
            </div>
          </td>
          <td style="padding: 8px 10px; font-size: 10px; color: #475569;">${p.departement?.libelle || 'N/A'}</td>
          <td style="padding: 8px 10px; font-size: 11px; font-weight: 600; color: #10b981;">${p.heure_entree || '-'}</td>
          <td style="padding: 8px 10px; font-size: 11px; color: #f59e0b;">${p.debut_pause || '-'}</td>
          <td style="padding: 8px 10px; font-size: 11px; color: #6366f1;">${p.fin_pause || '-'}</td>
          <td style="padding: 8px 10px; font-size: 11px; font-weight: 600; color: #ef4444;">${p.heure_sortie || '-'}</td>
          <td style="padding: 8px 10px;">
            <span style="display: inline-block; padding: 3px 10px; border-radius: 12px; font-size: 10px; font-weight: 600; background: ${status.bg}; color: ${status.color};">
              ${status.label}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    // Build leaves table
    const leavesRows = this.recentLeaves.slice(0, 10).map((l: any, index: number) => {
      const statusClass = this.getStatutClass(l.status_holiday || l.statut);
      const statusLabel = this.getStatutLabel(l.status_holiday || l.statut);
      const statusColors: any = {
        success: { bg: '#dcfce7', color: '#16a34a' },
        danger: { bg: '#fee2e2', color: '#dc2626' },
        warning: { bg: '#fef3c7', color: '#d97706' },
        info: { bg: '#e0e7ff', color: '#4f46e5' },
        secondary: { bg: '#f1f5f9', color: '#64748b' },
      };
      const sc = statusColors[statusClass] || statusColors.secondary;

      return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 6px 8px; font-size: 10px;">${index + 1}</td>
          <td style="padding: 6px 8px; font-size: 10px; font-weight: 600;">${l.employee?.prenom || ''} ${l.employee?.nom || ''}</td>
          <td style="padding: 6px 8px; font-size: 10px;">${l.type_holiday || l.type || 'Annuel'}</td>
          <td style="padding: 6px 8px; font-size: 10px;">${this.formatDate(l.date_debut)}</td>
          <td style="padding: 6px 8px; font-size: 10px;">${this.formatDate(l.date_fin)}</td>
          <td style="padding: 6px 8px; font-size: 10px; font-weight: 600;">${l.jours || '-'} j</td>
          <td style="padding: 6px 8px;">
            <span style="display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 9px; font-weight: 600; background: ${sc.bg}; color: ${sc.color};">
              ${statusLabel}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Dashboard RH - ${today}</title>
        <style>
          @page { size: A4 landscape; margin: 8mm 10mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', -apple-system, sans-serif; color: #1e293b; background: white; font-size: 11px; }
          .container { padding: 0; }

          .header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 12px; border-bottom: 3px solid #6366f1; margin-bottom: 15px; }
          .header-left { display: flex; align-items: center; gap: 12px; }
          .header-icon { width: 45px; height: 45px; background: linear-gradient(135deg, #6366f1, #8b5cf6); border-radius: 10px; display: flex; align-items: center; justify-content: center; color: white; font-size: 20px; }
          .header h1 { font-size: 20px; font-weight: 800; color: #1e293b; margin: 0; }
          .header p { font-size: 11px; color: #64748b; margin: 2px 0 0; }
          .header-right { text-align: right; }
          .date-badge { display: inline-block; padding: 6px 14px; background: #f1f5f9; border-radius: 20px; font-size: 11px; font-weight: 600; color: #475569; }

          .guinea-line { height: 4px; background: linear-gradient(90deg, #ce1126 33.33%, #fcd116 33.33%, #fcd116 66.66%, #009460 66.66%); border-radius: 2px; margin-bottom: 15px; }

          .stats-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 15px; }

          .main-content { display: grid; grid-template-columns: 1.5fr 1fr; gap: 15px; }

          .section { background: white; border-radius: 10px; border: 1px solid #e2e8f0; overflow: hidden; }
          .section-header { display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
          .section-header h3 { font-size: 12px; font-weight: 700; color: #1e293b; margin: 0; }
          .section-body { padding: 0; }

          table { width: 100%; border-collapse: collapse; }
          th { background: #f8fafc; padding: 8px 10px; text-align: left; font-size: 10px; font-weight: 600; color: #475569; border-bottom: 2px solid #e2e8f0; }

          .summary-box { display: flex; justify-content: center; gap: 20px; padding: 12px; background: #f8fafc; border-radius: 8px; margin-top: 10px; }
          .summary-item { text-align: center; }
          .summary-value { font-size: 20px; font-weight: 800; color: #1e293b; }
          .summary-label { font-size: 9px; color: #64748b; margin-top: 2px; }

          .footer { margin-top: 15px; text-align: center; padding-top: 10px; border-top: 1px solid #e2e8f0; }
          .footer p { font-size: 9px; color: #94a3b8; }
          .footer .confidential { color: #dc2626; font-weight: 700; font-size: 9px; margin-top: 4px; text-transform: uppercase; }

          @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="header-left">
              <div class="header-icon">📊</div>
              <div>
                <h1>TABLEAU DE BORD RH</h1>
                <p>Vue d'ensemble des données journalières</p>
              </div>
            </div>
            <div class="header-right">
              <div class="date-badge">📅 ${today}</div>
            </div>
          </div>

          <div class="guinea-line"></div>

          <div class="stats-grid">
            ${statsCardsHtml}
          </div>

          <div class="main-content">
            <div class="section">
              <div class="section-header">
                <span style="font-size: 14px;">👥</span>
                <h3>Présences du Jour (${this.todayPresences.length} enregistrements)</h3>
              </div>
              <div class="section-body">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Employé</th>
                      <th>Département</th>
                      <th>Arrivée</th>
                      <th>Déb. Pause</th>
                      <th>Fin Pause</th>
                      <th>Départ</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${presenceRows || '<tr><td colspan="8" style="text-align: center; padding: 20px; color: #64748b;">Aucune donnée</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 15px;">
              <div class="section">
                <div class="section-header">
                  <span style="font-size: 14px;">🏖️</span>
                  <h3>Demandes de Congés (${this.recentLeaves.length})</h3>
                </div>
                <div class="section-body">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Employé</th>
                        <th>Type</th>
                        <th>Début</th>
                        <th>Fin</th>
                        <th>Jours</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${leavesRows || '<tr><td colspan="7" style="text-align: center; padding: 15px; color: #64748b;">Aucune demande</td></tr>'}
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="summary-box">
                <div class="summary-item">
                  <div class="summary-value" style="color: #10b981;">${this.dailyStats.tauxPresence}%</div>
                  <div class="summary-label">Taux de Présence</div>
                </div>
                <div class="summary-item">
                  <div class="summary-value" style="color: #6366f1;">${this.employees.length}</div>
                  <div class="summary-label">Effectif Total</div>
                </div>
                <div class="summary-item">
                  <div class="summary-value" style="color: #f59e0b;">${this.leaveStats.pending}</div>
                  <div class="summary-label">Congés en Attente</div>
                </div>
                <div class="summary-item">
                  <div class="summary-value" style="color: #ef4444;">${this.activeSanctions.length}</div>
                  <div class="summary-label">Sanctions Actives</div>
                </div>
              </div>
            </div>
          </div>

          <div class="footer">
            <p>Document généré automatiquement le ${new Date().toLocaleString('fr-FR')} - SGRH - Système de Gestion des Ressources Humaines</p>
            <p class="confidential">Document Confidentiel - Usage Interne RH</p>
          </div>
        </div>

        <script>
          window.onload = function() { window.print(); };
          window.onafterprint = function() { window.close(); };
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      this.toastr.success('Export du dashboard généré');
    } else {
      this.toastr.error("Impossible d'ouvrir la fenêtre d'impression");
    }
  }

  getColorValue(color: string): string {
    const colors: { [key: string]: string } = {
      primary: '#6366f1',
      success: '#10b981',
      danger: '#ef4444',
      warning: '#f59e0b',
      info: '#06b6d4',
      accent: '#8b5cf6',
      secondary: '#64748b',
    };
    return colors[color] || '#6366f1';
  }

  getPresenceStatus(presence: any): { label: string; bg: string; color: string } {
    if (!presence.heure_entree) {
      return { label: 'Absent', bg: '#fee2e2', color: '#dc2626' };
    }
    if (presence.heure_sortie) {
      return { label: 'Terminé', bg: '#dcfce7', color: '#16a34a' };
    }
    if (presence.debut_pause && !presence.fin_pause) {
      return { label: 'En pause', bg: '#fef3c7', color: '#d97706' };
    }
    return { label: 'En cours', bg: '#e0e7ff', color: '#4f46e5' };
  }
}
