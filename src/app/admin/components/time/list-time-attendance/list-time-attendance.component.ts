import { Component, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AppSettingsService } from '../../../../shared/services/settings/app-settings.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { interval } from 'rxjs/internal/observable/interval';
import { Subscription } from 'rxjs/internal/Subscription';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { printFacture } from '../../../../app.component';
import { ExportService } from '../../../../shared/services/export/export.service';
import { GoogleChartsModule, ChartType } from 'angular-google-charts';

interface Stats {
  total: number;
  presents: number;
  absents: number;
  en_pause: number;
  en_cours: number;
  termines: number;
  taux_presence: number;
}

interface Employee {
  id: number;
  code_employee: string;
  prenom: string;
  nom: string;
}

@Component({
  selector: 'app-list-time-attendance',
  imports: [SHARED_IMPORTS, GoogleChartsModule],
  templateUrl: './list-time-attendance.component.html',
  styleUrl: './list-time-attendance.component.scss',
})
export class ListTimeAttendanceComponent {
  // Math for template
  Math = Math;

  // Tab actif
  activeTab = 0;

  // Dialog présences du jour
  showTodayDialog = false;

  // Fullscreen chart
  isChartFullscreen = false;

  // Charts configuration
  lineChartType: ChartType = ChartType.LineChart;
  pieChartType: ChartType = ChartType.PieChart;
  barChartType: ChartType = ChartType.ColumnChart;

  // Données pour les graphiques
  lineChartData: any[] = [];
  lineChartColumns: string[] = ['Date'];
  pieChartData: any[] = [];
  barChartData: any[] = [];

  // Options des graphiques
  lineChartOptions = {
    title: 'Évolution des Présences par Département',
    curveType: 'function',
    legend: { position: 'bottom' },
    hAxis: {
      title: 'Période',
      format: 'dd/MM/yyyy',
      gridlines: { color: '#f0f0f0' }
    },
    vAxis: { title: 'Nombre de pointages', minValue: 0, gridlines: { color: '#f0f0f0' } },
    colors: ['#6366f1', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ef4444'],
    chartArea: { width: '85%', height: '70%' },
    backgroundColor: 'transparent',
    pointSize: 6,
    lineWidth: 3,
  };

  pieChartOptions = {
    title: 'Répartition des Présences par Département',
    pieHole: 0.4,
    legend: { position: 'right', textStyle: { fontSize: 12 } },
    colors: ['#6366f1', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ef4444', '#ec4899', '#14b8a6'],
    chartArea: { width: '90%', height: '80%' },
    backgroundColor: 'transparent',
    pieSliceTextStyle: { fontSize: 12 },
  };

  barChartOptions = {
    title: 'Top Employés par Nombre de Pointages',
    legend: { position: 'none' },
    hAxis: { title: 'Employé', textStyle: { fontSize: 10 }, slantedText: true, slantedTextAngle: 45 },
    vAxis: { title: 'Pointages', minValue: 0, gridlines: { color: '#f0f0f0' } },
    colors: ['#6366f1'],
    chartArea: { width: '80%', height: '60%' },
    backgroundColor: 'transparent',
    bar: { groupWidth: '70%' },
  };

  // Daily status chart (Tab 1) - Bar Chart Horizontal
  dailyStatusChartData: any[] = [];
  dailyStatusChartColumns = ['Employé', 'Complet', 'En cours', 'En pause', 'Non terminé'];
  dailyStatusChartType: ChartType = ChartType.BarChart; // Horizontal bar chart
  dailyStatusChartOptions = {
    title: '',
    legend: { position: 'none' },
    hAxis: {
      minValue: 0,
      maxValue: 1,
      gridlines: { color: 'transparent' },
      textPosition: 'none',
      baselineColor: 'transparent'
    },
    vAxis: {
      textStyle: {
        fontSize: 12,
        fontName: 'Segoe UI, system-ui, sans-serif',
        color: '#1e293b',
        bold: true
      },
      gridlines: { color: 'transparent' }
    },
    colors: ['#10b981', '#6366f1', '#f59e0b', '#ef4444'],
    chartArea: { width: '70%', height: '88%', left: 140, top: 10 },
    backgroundColor: 'transparent',
    bar: { groupWidth: '65%' },
    isStacked: 'percent',
    animation: {
      startup: true,
      duration: 1200,
      easing: 'inAndOut'
    },
    tooltip: {
      textStyle: { fontSize: 13, fontName: 'Segoe UI' },
      showColorCode: true,
      trigger: 'both'
    },
    focusTarget: 'category'
  };

  // Statistiques pour l'analyse
  analyticsStats = {
    totalPointages: 0,
    avgPresenceRate: 0,
    topDepartment: '',
    topEmployee: '',
  };

  // Filtre pour l'analyse
  analyticsFilterForm!: FormGroup;

  // ============================================
  // ABSENCES ANALYSIS
  // ============================================
  absenceFilterForm!: FormGroup;
  absencesList: any[] = [];
  absencesDataSource = new MatTableDataSource<any>([]);
  absenceColumns = ['employe', 'departement', 'date', 'type', 'heures_manquees'];

  // Stats absences
  absenceStats = {
    totalAbsences: 0,
    totalHeuresManquees: 0,
    pointagesNonTermines: 0,
    tauxAbsence: 0,
  };

  // Chart data absences
  absenceByDeptData: any[] = [];
  absenceByServiceData: any[] = [];
  absenceEvolutionData: any[] = [];

  // Missing hours chart
  missingHoursChartData: any[] = [];
  missingHoursColumns: string[] = ['Date', 'Heures Manquées'];
  missingHoursOptions = {
    title: 'Évolution Quotidienne des Heures Manquées',
    curveType: 'function',
    legend: { position: 'bottom' },
    hAxis: {
      title: 'Date',
      format: 'dd/MM',
      gridlines: { color: '#f0f0f0' }
    },
    vAxis: {
      title: 'Heures',
      minValue: 0,
      gridlines: { color: '#f0f0f0' }
    },
    colors: ['#f59e0b'],
    chartArea: { width: '85%', height: '70%' },
    backgroundColor: 'transparent',
    pointSize: 8,
    lineWidth: 3,
    areaOpacity: 0.1,
  };

  // Options charts absences
  absencePieOptions = {
    title: 'Taux d\'Absence par Département',
    pieHole: 0.4,
    legend: { position: 'right', textStyle: { fontSize: 12 } },
    colors: ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#8b5cf6', '#6366f1', '#14b8a6'],
    chartArea: { width: '90%', height: '80%' },
    backgroundColor: 'transparent',
    pieSliceTextStyle: { fontSize: 12 },
  };

  absenceBarOptions = {
    title: 'Absences par Service',
    legend: { position: 'none' },
    hAxis: { title: 'Service/Département', textStyle: { fontSize: 10 }, slantedText: true, slantedTextAngle: 45 },
    vAxis: { title: 'Absences', minValue: 0, gridlines: { color: '#f0f0f0' } },
    colors: ['#ef4444'],
    chartArea: { width: '80%', height: '60%' },
    backgroundColor: 'transparent',
    bar: { groupWidth: '70%' },
  };

  absenceLineOptions = {
    title: 'Évolution du Taux d\'Absence',
    curveType: 'function',
    legend: { position: 'bottom' },
    hAxis: { title: 'Date', gridlines: { color: '#f0f0f0' } },
    vAxis: { title: 'Taux (%)', minValue: 0, maxValue: 100, gridlines: { color: '#f0f0f0' } },
    colors: ['#ef4444', '#f59e0b'],
    chartArea: { width: '85%', height: '65%' },
    backgroundColor: 'transparent',
    pointSize: 6,
    lineWidth: 3,
  };

  @ViewChild('absencePaginator') absencePaginator!: MatPaginator;

  listePresence: any[] = [];
  dataSource: any = new MatTableDataSource([]);
  displayedColumns: string[] = [
    'no',
    'employe',
    'departement',
    'pointages',
    'motif',
    'statut',
  ];

  // Liste des employés pour le filtre
  employees: Employee[] = [];

  // Statistiques
  stats: Stats = {
    total: 0,
    presents: 0,
    absents: 0,
    en_pause: 0,
    en_cours: 0,
    termines: 0,
    taux_presence: 0,
  };

  // Formulaire de filtres
  filterForm!: FormGroup;
  isLoading = false;
  isFilterMode = false;

  // Export panel
  showExportPanel = false;
  exportOrientation: 'portrait' | 'landscape' = 'landscape';
  exportColumns = [
    { key: 'no', label: 'N°', checked: true },
    { key: 'code_employee', label: 'Code Employé', checked: true },
    { key: 'prenom', label: 'Prénom', checked: true },
    { key: 'nom', label: 'Nom', checked: true },
    { key: 'departement', label: 'Département', checked: true },
    { key: 'fonction', label: 'Fonction', checked: false },
    { key: 'heure_entree', label: 'Arrivée', checked: true },
    { key: 'debut_pause', label: 'Début Pause', checked: true },
    { key: 'fin_pause', label: 'Fin Pause', checked: true },
    { key: 'heure_sortie', label: 'Départ', checked: true },
    { key: 'motif', label: 'Motif', checked: false },
    { key: 'statut', label: 'Statut', checked: true },
  ];

  // Fullscreen
  isFullscreen = false;

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private refreshSubscription!: Subscription;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private fb: FormBuilder,
    private exportService: ExportService,
    private appSettings: AppSettingsService
  ) {}

  /**
   * Get default photo URL from settings
   */
  get defaultPhoto(): string {
    return this.appSettings.getDefaultPhotoUrl();
  }

  ngOnInit(): void {
    this.initFilterForm();
    this.initAnalyticsFilterForm();
    this.initAbsenceFilterForm();
    this.setupFilterPredicate(); // IMPORTANT: Configurer le filtre
    this.loadPresenceToday();
    this.loadEmployees();

    // Rafraîchissement automatique basé sur les paramètres
    this.refreshSubscription = interval(this.appSettings.getRefreshInterval()).subscribe(() => {
      if (!this.isFilterMode) {
        this.loadPresenceToday();
      }
    });
  }

  /**
   * Initialiser le formulaire de filtres pour les absences
   */
  initAbsenceFilterForm(): void {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    this.absenceFilterForm = this.fb.group({
      date_debut: [firstDayOfMonth.toISOString().split('T')[0], Validators.required],
      date_fin: [today.toISOString().split('T')[0], Validators.required],
    });
  }

  /**
   * Initialiser le formulaire de filtres pour l'analyse
   */
  initAnalyticsFilterForm(): void {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    this.analyticsFilterForm = this.fb.group({
      date_debut: [firstDayOfMonth.toISOString().split('T')[0], Validators.required],
      date_fin: [today.toISOString().split('T')[0], Validators.required],
    });
  }

  /**
   * Charger les données pour les graphiques
   */
  loadAnalyticsData(): void {
    const filters = this.analyticsFilterForm.value;

    if (!filters.date_debut || !filters.date_fin) {
      this.toastr.warning('Veuillez sélectionner une période');
      return;
    }

    this.isLoading = true;

    this.service.getall('rh', 'pointages', true, {
      date_debut: filters.date_debut,
      date_fin: filters.date_fin,
    }).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.processAnalyticsData(data);
        this.isLoading = false;
        this.toastr.success(`${data.length} pointages analysés`);
      },
      error: (error) => {
        console.error('Erreur chargement analytics:', error);
        this.toastr.error('Erreur lors du chargement des données');
        this.isLoading = false;
      },
    });
  }

  /**
   * Traiter les données pour les graphiques
   */
  processAnalyticsData(data: any[]): void {
    // Grouper par département
    const deptMap = new Map<string, number>();
    const employeeMap = new Map<string, { count: number; name: string }>();
    const dateMap = new Map<string, Map<string, number>>();

    data.forEach((item) => {
      const deptName = item.departement?.libelle || 'Non affecté';
      const empName = `${item.employee?.prenom || ''} ${item.employee?.nom || ''}`.trim();
      const date = item.date_pointage || item.created_at?.split('T')[0] || 'N/A';

      // Comptage par département
      deptMap.set(deptName, (deptMap.get(deptName) || 0) + 1);

      // Comptage par employé
      if (empName) {
        const existing = employeeMap.get(empName) || { count: 0, name: empName };
        existing.count++;
        employeeMap.set(empName, existing);
      }

      // Comptage par date et département pour le graphique linéaire
      if (!dateMap.has(date)) {
        dateMap.set(date, new Map());
      }
      const dateDepts = dateMap.get(date)!;
      dateDepts.set(deptName, (dateDepts.get(deptName) || 0) + 1);
    });

    // Préparer les données pour le graphique circulaire (Pie Chart)
    this.pieChartData = Array.from(deptMap.entries()).map(([dept, count]) => [dept, count]);

    // Préparer les données pour le graphique en barres (Top employés)
    const topEmployees = Array.from(employeeMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    this.barChartData = topEmployees.map((emp) => [emp.name, emp.count]);

    // Préparer les données pour le graphique linéaire
    const allDepts = Array.from(deptMap.keys());
    const sortedDates = Array.from(dateMap.keys()).sort();

    // Data rows - convertir les dates en objets Date pour Google Charts
    const lineRows = sortedDates.map((dateStr) => {
      const dateDepts = dateMap.get(dateStr)!;
      // Convertir la chaîne de date en objet Date
      const dateParts = dateStr.split('-');
      const dateObj = dateParts.length === 3
        ? new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]))
        : new Date();
      const row: any[] = [dateObj];
      allDepts.forEach((dept) => {
        row.push(dateDepts.get(dept) || 0);
      });
      return row;
    });

    this.lineChartData = lineRows;

    // Mettre à jour les colonnes du graphique linéaire
    this.lineChartColumns = ['Date', ...allDepts];

    // Calculer les statistiques d'analyse
    this.analyticsStats.totalPointages = data.length;
    this.analyticsStats.avgPresenceRate = data.length > 0
      ? Math.round((data.filter((d) => d.heure_entree).length / data.length) * 100)
      : 0;

    // Top département
    const topDept = Array.from(deptMap.entries()).sort((a, b) => b[1] - a[1])[0];
    this.analyticsStats.topDepartment = topDept ? `${topDept[0]} (${topDept[1]})` : 'N/A';

    // Top employé
    this.analyticsStats.topEmployee = topEmployees.length > 0
      ? `${topEmployees[0].name} (${topEmployees[0].count})`
      : 'N/A';
  }

  /**
   * Changement d'onglet
   */
  onTabChange(index: number): void {
    this.activeTab = index;
    if (index === 1 && this.pieChartData.length === 0) {
      // Charger les données d'analyse si pas encore chargées
      this.loadAnalyticsData();
    }
  }

  /**
   * Exporter le rapport d'analyse en PDF
   */
  exportAnalyticsToPDF(): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error("Impossible d'ouvrir la fenêtre d'impression");
      return;
    }

    const filters = this.analyticsFilterForm.value;
    const today = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    // Créer le tableau des départements
    const deptRows = this.pieChartData
      .map((row: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${row[0]}</td>
          <td><strong>${row[1]}</strong></td>
          <td>${this.analyticsStats.totalPointages > 0 ? Math.round((row[1] / this.analyticsStats.totalPointages) * 100) : 0}%</td>
        </tr>
      `)
      .join('');

    // Créer le tableau des top employés
    const empRows = this.barChartData
      .map((row: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${row[0]}</td>
          <td><strong>${row[1]}</strong></td>
        </tr>
      `)
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Rapport d'Analyse des Présences</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #333; font-size: 12px; }
          .header { text-align: center; margin-bottom: 25px; padding-bottom: 15px; border-bottom: 3px solid #035397; }
          .header h1 { color: #035397; font-size: 22px; margin-bottom: 5px; }
          .header p { color: #666; font-size: 12px; }
          .guinea-line { height: 4px; background: linear-gradient(90deg, #ce1126 33.33%, #fcd116 33.33%, #fcd116 66.66%, #009460 66.66%); margin: 15px 0; border-radius: 2px; }
          .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 25px; }
          .stat-card { background: #f8fafc; padding: 15px; border-radius: 8px; text-align: center; border-left: 4px solid #035397; }
          .stat-card.success { border-left-color: #4caf50; }
          .stat-card.warning { border-left-color: #ff9800; }
          .stat-card.info { border-left-color: #2196f3; }
          .stat-value { font-size: 24px; font-weight: 700; color: #035397; }
          .stat-label { font-size: 10px; color: #666; margin-top: 5px; text-transform: uppercase; }
          .section { margin-bottom: 25px; }
          .section-title { font-size: 14px; font-weight: 600; color: #035397; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #e0e0e0; display: flex; align-items: center; gap: 8px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { background: #035397; color: white; padding: 10px 8px; text-align: left; font-weight: 600; }
          td { padding: 8px; border-bottom: 1px solid #e2e8f0; }
          tr:nth-child(even) { background: #f8fafc; }
          .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #94a3b8; padding-top: 15px; border-top: 1px solid #e2e8f0; }
          .two-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
          @media print {
            body { padding: 10px; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>RAPPORT D'ANALYSE DES PRÉSENCES</h1>
          <p>Période: Du ${filters.date_debut} au ${filters.date_fin}</p>
        </div>

        <div class="guinea-line"></div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">${this.analyticsStats.totalPointages}</div>
            <div class="stat-label">Total Pointages</div>
          </div>
          <div class="stat-card success">
            <div class="stat-value">${this.analyticsStats.avgPresenceRate}%</div>
            <div class="stat-label">Taux de Présence</div>
          </div>
          <div class="stat-card warning">
            <div class="stat-value">${this.pieChartData.length}</div>
            <div class="stat-label">Départements</div>
          </div>
          <div class="stat-card info">
            <div class="stat-value">${this.barChartData.length}</div>
            <div class="stat-label">Employés Actifs</div>
          </div>
        </div>

        <div class="two-columns">
          <div class="section">
            <div class="section-title">📊 Répartition par Département</div>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Département</th>
                  <th>Pointages</th>
                  <th>%</th>
                </tr>
              </thead>
              <tbody>${deptRows}</tbody>
            </table>
          </div>

          <div class="section">
            <div class="section-title">🏆 Top 10 Employés</div>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Employé</th>
                  <th>Pointages</th>
                </tr>
              </thead>
              <tbody>${empRows}</tbody>
            </table>
          </div>
        </div>

        <div class="footer">
          <p>Document généré le ${today} - SGRH - Système de Gestion des Ressources Humaines</p>
          <p style="margin-top: 5px; color: #dc3545; font-weight: 600;">DOCUMENT CONFIDENTIEL</p>
        </div>

        <script>
          window.onload = function() { window.print(); };
          window.onafterprint = function() { window.close(); };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    this.toastr.success('Rapport PDF généré avec succès');
  }

  // ============================================
  // ABSENCES ANALYSIS METHODS
  // ============================================

  /**
   * Charger les données d'absences
   */
  loadAbsencesData(): void {
    const filters = this.absenceFilterForm.value;

    if (!filters.date_debut || !filters.date_fin) {
      this.toastr.warning('Veuillez sélectionner une période');
      return;
    }

    this.isLoading = true;

    this.service.getall('rh', 'pointages', true, {
      date_debut: filters.date_debut,
      date_fin: filters.date_fin,
    }).subscribe({
      next: (res: any) => {
        const data = res.data || [];
        this.processAbsencesData(data);
        this.isLoading = false;

        // Connect paginator after view updates (ngIf becomes true)
        setTimeout(() => {
          if (this.absencePaginator) {
            this.absencesDataSource.paginator = this.absencePaginator;
          }
        }, 100);

        this.toastr.success(`Analyse des absences terminée`);
      },
      error: (error) => {
        console.error('Erreur chargement absences:', error);
        this.toastr.error('Erreur lors de l\'analyse des absences');
        this.isLoading = false;
      },
    });
  }

  /**
   * Traiter les données d'absences
   */
  processAbsencesData(data: any[]): void {
    const absences: any[] = [];
    const deptAbsences = new Map<string, number>();
    const dateAbsences = new Map<string, { absents: number; total: number }>();

    let totalHeures = 0;
    let nonTermines = 0;

    data.forEach((item) => {
      const dept = item.departement?.libelle || 'Non affecté';
      const date = item.date_pointage || 'N/A';

      // Initialiser compteur date
      if (!dateAbsences.has(date)) {
        dateAbsences.set(date, { absents: 0, total: 0 });
      }
      const dateStats = dateAbsences.get(date)!;
      dateStats.total++;

      // Absence = pas d'heure d'entrée
      if (!item.heure_entree) {
        deptAbsences.set(dept, (deptAbsences.get(dept) || 0) + 1);
        dateStats.absents++;

        absences.push({
          ...item,
          typeLabel: 'Absence',
          typeClass: 'type-absent',
          typeIcon: 'person_off',
          heuresManquees: 8,
        });
        totalHeures += 8;
      }
      // Pointage non terminé
      else if (item.heure_entree && !item.heure_sortie) {
        nonTermines++;
        const heuresManquees = this.calculateMissingHours(item.heure_entree);

        absences.push({
          ...item,
          typeLabel: 'Non terminé',
          typeClass: 'type-incomplete',
          typeIcon: 'pending_actions',
          heuresManquees: heuresManquees,
        });
        totalHeures += heuresManquees;
      }
      // Retard
      else if (item.heure_entree && this.isLate(item.heure_entree)) {
        const retardMinutes = this.calculateLateMinutes(item.heure_entree);

        absences.push({
          ...item,
          typeLabel: `Retard (${retardMinutes}min)`,
          typeClass: 'type-late',
          typeIcon: 'schedule',
          heuresManquees: Math.round(retardMinutes / 60 * 10) / 10,
        });
        totalHeures += retardMinutes / 60;
      }
    });

    // Stats
    this.absenceStats.totalAbsences = absences.filter(a => a.typeClass === 'type-absent').length;
    this.absenceStats.totalHeuresManquees = Math.round(totalHeures);
    this.absenceStats.pointagesNonTermines = nonTermines;
    this.absenceStats.tauxAbsence = data.length > 0
      ? Math.round((this.absenceStats.totalAbsences / data.length) * 100)
      : 0;

    this.absencesList = absences;
    this.absencesDataSource.data = absences;

    // Pie chart
    this.absenceByDeptData = Array.from(deptAbsences.entries())
      .map(([dept, count]) => [dept, count])
      .sort((a, b) => (b[1] as number) - (a[1] as number));

    this.absenceByServiceData = this.absenceByDeptData.slice(0, 8);

    // Line chart évolution absences
    const sortedDates = Array.from(dateAbsences.keys()).sort();
    this.absenceEvolutionData = [
      ['Date', 'Taux Absence (%)', 'Absents'],
      ...sortedDates.map((date) => {
        const stats = dateAbsences.get(date)!;
        const taux = stats.total > 0 ? Math.round((stats.absents / stats.total) * 100) : 0;
        return [date, taux, stats.absents];
      }),
    ];

    // Missing hours chart - grouper par date
    const hoursPerDay = new Map<string, number>();
    absences.forEach((absence) => {
      const date = absence.date_pointage || 'N/A';
      hoursPerDay.set(date, (hoursPerDay.get(date) || 0) + (absence.heuresManquees || 0));
    });

    // Préparer les données avec des objets Date
    this.missingHoursChartData = Array.from(hoursPerDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([dateStr, hours]) => {
        const dateParts = dateStr.split('-');
        const dateObj = dateParts.length === 3
          ? new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]))
          : new Date();
        return [dateObj, Math.round(hours * 10) / 10];
      });
  }

  /**
   * Check if an entry time is late (using app settings)
   */
  isLate(heureEntree: string): boolean {
    return this.appSettings.isLate(heureEntree);
  }

  /**
   * Calculate late minutes (using app settings)
   */
  calculateLateMinutes(heureEntree: string): number {
    return this.appSettings.calculateLateMinutes(heureEntree);
  }

  /**
   * Calculate missing hours based on work schedule from settings
   */
  calculateMissingHours(heureEntree: string): number {
    if (!heureEntree) return this.appSettings.getWorkDayHours();

    const now = new Date();
    const [h, m] = heureEntree.split(':').map(Number);
    const entreeDate = new Date();
    entreeDate.setHours(h, m, 0);

    // Get work end hour from settings
    const workEndMinutes = this.appSettings.getWorkEndMinutes();
    const workEndHour = Math.floor(workEndMinutes / 60);

    if (now.getHours() < workEndHour) {
      const houresTravaillees = (now.getTime() - entreeDate.getTime()) / (1000 * 60 * 60);
      return Math.max(0, Math.round((this.appSettings.getWorkDayHours() - houresTravaillees) * 10) / 10);
    }
    return 0;
  }

  /**
   * Exporter le rapport d'absences en PDF
   */
  exportAbsencesPDF(): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error("Impossible d'ouvrir la fenêtre d'impression");
      return;
    }

    const filters = this.absenceFilterForm.value;
    const today = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    const deptRows = this.absenceByDeptData
      .map((row: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${row[0]}</td>
          <td><strong style="color: #f44336;">${row[1]}</strong></td>
          <td>${this.absenceStats.totalAbsences > 0 ? Math.round((row[1] / this.absenceStats.totalAbsences) * 100) : 0}%</td>
        </tr>
      `)
      .join('');

    const detailRows = this.absencesList.slice(0, 50)
      .map((row: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${row.employee?.prenom || ''} ${row.employee?.nom || ''}</td>
          <td>${row.employee?.code_employee || 'N/A'}</td>
          <td>${row.departement?.libelle || 'N/A'}</td>
          <td>${row.date_pointage || 'N/A'}</td>
          <td><span class="badge-${row.typeClass}">${row.typeLabel}</span></td>
          <td>${row.heuresManquees || 0}h</td>
        </tr>
      `)
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Rapport d'Analyse des Absences</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 15px; color: #333; font-size: 11px; }
          .header { text-align: center; margin-bottom: 20px; padding-bottom: 12px; border-bottom: 3px solid #f44336; }
          .header h1 { color: #f44336; font-size: 20px; margin-bottom: 5px; }
          .header p { color: #666; font-size: 11px; }
          .guinea-line { height: 4px; background: linear-gradient(90deg, #ce1126 33.33%, #fcd116 33.33%, #fcd116 66.66%, #009460 66.66%); margin: 12px 0; border-radius: 2px; }
          .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
          .stat-card { background: #f8fafc; padding: 12px; border-radius: 6px; text-align: center; }
          .stat-card.danger { border-left: 4px solid #f44336; }
          .stat-card.warning { border-left: 4px solid #ff9800; }
          .stat-card.info { border-left: 4px solid #2196f3; }
          .stat-card.purple { border-left: 4px solid #9c27b0; }
          .stat-value { font-size: 22px; font-weight: 700; }
          .stat-value.danger { color: #f44336; }
          .stat-value.warning { color: #ff9800; }
          .stat-value.info { color: #2196f3; }
          .stat-value.purple { color: #9c27b0; }
          .stat-label { font-size: 9px; color: #666; margin-top: 4px; text-transform: uppercase; }
          .section { margin-bottom: 20px; }
          .section-title { font-size: 13px; font-weight: 600; color: #333; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 2px solid #e0e0e0; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          th { background: #f44336; color: white; padding: 8px 6px; text-align: left; font-weight: 600; }
          td { padding: 6px; border-bottom: 1px solid #e2e8f0; }
          tr:nth-child(even) { background: #f8fafc; }
          .badge-type-absent { background: #ffebee; color: #c62828; padding: 2px 6px; border-radius: 4px; font-size: 9px; }
          .badge-type-incomplete { background: #fff3e0; color: #e65100; padding: 2px 6px; border-radius: 4px; font-size: 9px; }
          .badge-type-late { background: #e3f2fd; color: #1565c0; padding: 2px 6px; border-radius: 4px; font-size: 9px; }
          .footer { margin-top: 25px; text-align: center; font-size: 9px; color: #94a3b8; padding-top: 12px; border-top: 1px solid #e2e8f0; }
          .two-columns { display: grid; grid-template-columns: 1fr 2fr; gap: 15px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📊 RAPPORT D'ANALYSE DES ABSENCES</h1>
          <p>Période: Du ${filters.date_debut} au ${filters.date_fin}</p>
        </div>
        <div class="guinea-line"></div>
        <div class="stats-grid">
          <div class="stat-card danger">
            <div class="stat-value danger">${this.absenceStats.totalAbsences}</div>
            <div class="stat-label">Total Absences</div>
          </div>
          <div class="stat-card warning">
            <div class="stat-value warning">${this.absenceStats.totalHeuresManquees}h</div>
            <div class="stat-label">Heures Manquées</div>
          </div>
          <div class="stat-card info">
            <div class="stat-value info">${this.absenceStats.pointagesNonTermines}</div>
            <div class="stat-label">Pointages Non Terminés</div>
          </div>
          <div class="stat-card purple">
            <div class="stat-value purple">${this.absenceStats.tauxAbsence}%</div>
            <div class="stat-label">Taux d'Absence</div>
          </div>
        </div>
        <div class="two-columns">
          <div class="section">
            <div class="section-title">📍 Absences par Département</div>
            <table>
              <thead><tr><th>#</th><th>Département</th><th>Absences</th><th>%</th></tr></thead>
              <tbody>${deptRows}</tbody>
            </table>
          </div>
          <div class="section">
            <div class="section-title">📋 Détail des Absences</div>
            <table>
              <thead><tr><th>#</th><th>Employé</th><th>Code</th><th>Département</th><th>Date</th><th>Type</th><th>Heures</th></tr></thead>
              <tbody>${detailRows}</tbody>
            </table>
          </div>
        </div>
        <div class="footer">
          <p>Document généré le ${today} - SGRH</p>
          <p style="margin-top: 5px; color: #f44336; font-weight: 600;">DOCUMENT CONFIDENTIEL - USAGE RH</p>
        </div>
        <script>
          window.onload = function() { window.print(); };
          window.onafterprint = function() { window.close(); };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    this.toastr.success('Rapport absences PDF généré');
  }

  ngOnDestroy(): void {
    if (this.refreshSubscription) {
      this.refreshSubscription.unsubscribe();
    }
  }

  /**
   * Initialiser le formulaire de filtres
   */
  initFilterForm(): void {
    const today = new Date().toISOString().split('T')[0];

    this.filterForm = this.fb.group({
      date_debut: [today, Validators.required],
      date_fin: [null],
      employee_id: [null],
    });
  }

  /**
   * Charger la liste des employés pour le filtre
   */
  loadEmployees(): void {
    this.service.getall('rh', 'employees', true).subscribe({
      next: (res: any) => {
        this.employees = (res.data || []).map((emp: any) => ({
          id: emp.id,
          code_employee: emp.code_employee,
          prenom: emp.prenom,
          nom: emp.nom,
        }));
      },
      error: (error) => {
        console.error('Erreur chargement employés:', error);
      },
    });
  }

  // Filtre de recherche rapide
  quickSearchTerm = '';
  selectedEmployeeFilter: number | null = null;

  /**
   * Configurer le filtre personnalisé pour la recherche rapide + employé
   */
  setupFilterPredicate(): void {
    this.dataSource.filterPredicate = (data: any, filter: string): boolean => {
      // Parser le filtre combiné
      let filterObj = { search: '', employeeId: null as number | null };
      try {
        filterObj = JSON.parse(filter);
      } catch {
        filterObj.search = filter;
      }

      // Filtre par employé
      if (filterObj.employeeId && data.employee?.id !== filterObj.employeeId) {
        return false;
      }

      // Filtre par recherche texte
      if (filterObj.search) {
        const searchStr = filterObj.search.toLowerCase();
        const code = data.employee?.code_employee?.toLowerCase() || '';
        const prenom = data.employee?.prenom?.toLowerCase() || '';
        const nom = data.employee?.nom?.toLowerCase() || '';
        const email = data.employee?.email?.toLowerCase() || '';
        const dept = data.departement?.libelle?.toLowerCase() || '';
        const fonction = data.fonction?.libelle?.toLowerCase() || '';

        const matchesSearch = (
          code.includes(searchStr) ||
          prenom.includes(searchStr) ||
          nom.includes(searchStr) ||
          email.includes(searchStr) ||
          dept.includes(searchStr) ||
          fonction.includes(searchStr)
        );

        if (!matchesSearch) return false;
      }

      return true;
    };
  }

  /**
   * Appliquer tous les filtres combinés
   */
  applyAllFilters(): void {
    const filterValue = JSON.stringify({
      search: this.quickSearchTerm,
      employeeId: this.selectedEmployeeFilter
    });
    this.dataSource.filter = filterValue;

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  /**
   * Filtre par employé (sélection dropdown)
   */
  onEmployeeFilterChange(employeeId: number | null): void {
    this.selectedEmployeeFilter = employeeId;
    this.applyAllFilters();
  }

  /**
   * Charger les présences d'aujourd'hui (par défaut)
   */
  loadPresenceToday(): void {
    this.isLoading = true;

    this.service.getall('rh', 'pointages/today', true).subscribe({
      next: (res: any) => {
        this.listePresence = res.data || [];
        this.dataSource.data = this.listePresence;

        // Réappliquer le paginator après chargement des données
        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
        });

        this.calculateStats();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Erreur chargement:', error);
        this.toastr.error('Erreur lors du chargement des présences');
        this.isLoading = false;
      },
    });
  }

  /**
   * Charger les présences avec filtres personnalisés
   */
  loadPresenceWithFilters(): void {
    if (!this.filterForm.get('date_debut')?.value) {
      this.toastr.warning('La date de début est obligatoire');
      return;
    }

    this.isLoading = true;
    this.isFilterMode = true;

    const filters = this.filterForm.value;
    const params: any = {
      date_debut: filters.date_debut,
    };

    if (filters.date_fin) {
      params.date_fin = filters.date_fin;
    }

    if (filters.employee_id) {
      params.employee_id = filters.employee_id;
    }

    // Utiliser getall avec params (méthode mise à jour)
    this.service.getall('rh', 'pointages', true, params).subscribe({
      next: (res: any) => {
        this.listePresence = res.data || [];
        this.dataSource.data = this.listePresence;

        // Réappliquer le paginator
        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
        });

        this.calculateStats();
        this.isLoading = false;

        // Message de succès
        const periode = filters.date_fin
          ? `du ${filters.date_debut} au ${filters.date_fin}`
          : `du ${filters.date_debut}`;
        this.toastr.success(
          `${this.listePresence.length} présences chargées ${periode}`
        );
      },
      error: (error) => {
        console.error('Erreur chargement:', error);
        this.toastr.error('Erreur lors du chargement des présences');
        this.isLoading = false;
      },
    });
  }

  /**
   * Calculer les statistiques
   */
  calculateStats(): void {
    this.stats.total = this.listePresence.length;
    this.stats.presents = 0;
    this.stats.absents = 0;
    this.stats.en_pause = 0;
    this.stats.en_cours = 0;
    this.stats.termines = 0;

    this.listePresence.forEach((presence) => {
      if (!presence.heure_entree) {
        this.stats.absents++;
      } else {
        this.stats.presents++;

        if (presence.heure_sortie) {
          this.stats.termines++;
        } else if (presence.debut_pause && !presence.fin_pause) {
          this.stats.en_pause++;
        } else {
          this.stats.en_cours++;
        }
      }
    });

    this.stats.taux_presence =
      this.stats.total > 0
        ? Math.round((this.stats.presents / this.stats.total) * 100)
        : 0;

    // Générer les données du graphique de statut du jour
    this.generateDailyStatusChart();
  }

  // Custom employee progress data
  employeeProgressData: any[] = [];

  /**
   * Générer le graphique de statut du jour
   */
  generateDailyStatusChart(): void {
    // Préparer les données: [Employé, Complet, En cours, En pause, Non terminé]
    const chartData: any[] = [];

    this.listePresence.slice(0, 20).forEach((presence) => { // Limiter à 20 pour lisibilité
      const empName = `${presence.employee?.prenom?.charAt(0) || ''}. ${presence.employee?.nom || ''}`;
      const statut = this.getStatut(presence);

      // Valeurs pour chaque statut (stacked bar)
      let complet = 0, enCours = 0, enPause = 0, nonTermine = 0;

      switch (statut) {
        case 'termine':
          complet = 1;
          break;
        case 'en_cours':
        case 'apres_pause':
          enCours = 1;
          break;
        case 'en_pause':
          enPause = 1;
          break;
        case 'absent':
        default:
          nonTermine = 1;
          break;
      }

      chartData.push([empName, complet, enCours, enPause, nonTermine]);
    });

    this.dailyStatusChartData = chartData;

    // Generate custom progress data
    this.generateEmployeeProgressData();
  }

  /**
   * Generate custom progress data for visual bars
   * Based on working hours 08:00 - 20:00 (12 hours)
   */
  generateEmployeeProgressData(): void {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinutes = now.getMinutes();

    // Working day: 08:00 to 20:00 = 12 hours = 720 minutes
    const dayStart = 8; // 08:00
    const dayEnd = 20; // 20:00
    const totalDayMinutes = (dayEnd - dayStart) * 60; // 720 minutes

    // Current position in the day (0 to 100%)
    const currentDayMinutes = Math.max(0, Math.min((currentHour - dayStart) * 60 + currentMinutes, totalDayMinutes));
    const dayProgress = (currentDayMinutes / totalDayMinutes) * 100;

    // Check if day is over (past 20:00)
    const isDayOver = currentHour >= dayEnd;

    this.employeeProgressData = this.listePresence.slice(0, 25).map((presence) => {
      const statut = this.getStatut(presence);
      const empName = `${presence.employee?.prenom || ''} ${presence.employee?.nom || ''}`;
      const empCode = presence.employee?.code_employee || 'N/A';
      const empPhoto = presence.employee?.photo || this.defaultPhoto;

      // Calculate progress based on pointages
      let progress = 0;
      let statusClass = 'absent';
      let statusLabel = 'Absent';
      let segments: any[] = [];

      if (presence.heure_entree) {
        const [entreeH, entreeM] = presence.heure_entree.split(':').map(Number);
        const entreeMinutes = (entreeH - dayStart) * 60 + entreeM;
        const entreePercent = Math.max(0, (entreeMinutes / totalDayMinutes) * 100);

        if (presence.heure_sortie) {
          // Journée terminée
          const [sortieH, sortieM] = presence.heure_sortie.split(':').map(Number);
          const sortieMinutes = (sortieH - dayStart) * 60 + sortieM;
          const sortiePercent = Math.min(100, (sortieMinutes / totalDayMinutes) * 100);

          progress = sortiePercent;
          statusClass = 'complete';
          statusLabel = 'Terminé';

          // Check for pause
          if (presence.debut_pause && presence.fin_pause) {
            const [pauseDebH, pauseDebM] = presence.debut_pause.split(':').map(Number);
            const [pauseFinH, pauseFinM] = presence.fin_pause.split(':').map(Number);
            const pauseDebPercent = Math.max(0, ((pauseDebH - dayStart) * 60 + pauseDebM) / totalDayMinutes * 100);
            const pauseFinPercent = Math.min(100, ((pauseFinH - dayStart) * 60 + pauseFinM) / totalDayMinutes * 100);

            segments = [
              { start: entreePercent, end: pauseDebPercent, type: 'working' },
              { start: pauseDebPercent, end: pauseFinPercent, type: 'pause' },
              { start: pauseFinPercent, end: sortiePercent, type: 'complete' }
            ];
          } else {
            segments = [{ start: entreePercent, end: sortiePercent, type: 'complete' }];
          }
        } else if (isDayOver) {
          // Journée dépassée sans terminer
          progress = 100;
          statusClass = 'overtime';
          statusLabel = 'Dépassé';

          if (presence.debut_pause && presence.fin_pause) {
            const [pauseDebH, pauseDebM] = presence.debut_pause.split(':').map(Number);
            const [pauseFinH, pauseFinM] = presence.fin_pause.split(':').map(Number);
            const pauseDebPercent = ((pauseDebH - dayStart) * 60 + pauseDebM) / totalDayMinutes * 100;
            const pauseFinPercent = ((pauseFinH - dayStart) * 60 + pauseFinM) / totalDayMinutes * 100;

            segments = [
              { start: entreePercent, end: pauseDebPercent, type: 'working' },
              { start: pauseDebPercent, end: pauseFinPercent, type: 'pause' },
              { start: pauseFinPercent, end: 100, type: 'overtime' }
            ];
          } else if (presence.debut_pause) {
            const [pauseDebH, pauseDebM] = presence.debut_pause.split(':').map(Number);
            const pauseDebPercent = ((pauseDebH - dayStart) * 60 + pauseDebM) / totalDayMinutes * 100;

            segments = [
              { start: entreePercent, end: pauseDebPercent, type: 'working' },
              { start: pauseDebPercent, end: 100, type: 'overtime' }
            ];
          } else {
            segments = [
              { start: entreePercent, end: 100, type: 'overtime' }
            ];
          }
        } else if (presence.debut_pause && !presence.fin_pause) {
          // En pause
          const [pauseDebH, pauseDebM] = presence.debut_pause.split(':').map(Number);
          const pauseDebPercent = ((pauseDebH - dayStart) * 60 + pauseDebM) / totalDayMinutes * 100;

          progress = dayProgress;
          statusClass = 'pause';
          statusLabel = 'En pause';

          segments = [
            { start: entreePercent, end: pauseDebPercent, type: 'working' },
            { start: pauseDebPercent, end: dayProgress, type: 'pause' }
          ];
        } else if (presence.fin_pause) {
          // Après pause, en cours
          const [pauseDebH, pauseDebM] = presence.debut_pause.split(':').map(Number);
          const [pauseFinH, pauseFinM] = presence.fin_pause.split(':').map(Number);
          const pauseDebPercent = ((pauseDebH - dayStart) * 60 + pauseDebM) / totalDayMinutes * 100;
          const pauseFinPercent = ((pauseFinH - dayStart) * 60 + pauseFinM) / totalDayMinutes * 100;

          progress = dayProgress;
          statusClass = 'working';
          statusLabel = 'En travail';

          segments = [
            { start: entreePercent, end: pauseDebPercent, type: 'working' },
            { start: pauseDebPercent, end: pauseFinPercent, type: 'pause' },
            { start: pauseFinPercent, end: dayProgress, type: 'working' }
          ];
        } else {
          // En cours (pas de pause)
          progress = dayProgress;
          statusClass = 'working';
          statusLabel = 'En travail';

          segments = [{ start: entreePercent, end: dayProgress, type: 'working' }];
        }
      } else if (isDayOver) {
        // Absent et journée terminée
        statusClass = 'absent-over';
        statusLabel = 'Non pointé';
      }

      return {
        name: empName,
        code: empCode,
        photo: empPhoto,
        heureEntree: presence.heure_entree || null,
        heureSortie: presence.heure_sortie || null,
        debutPause: presence.debut_pause || null,
        finPause: presence.fin_pause || null,
        progress,
        statusClass,
        statusLabel,
        segments,
        dayProgress
      };
    });
  }

  /**
   * Get current time indicator position
   */
  getCurrentTimePosition(): number {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinutes = now.getMinutes();
    const dayStart = 8;
    const dayEnd = 20;
    const totalDayMinutes = (dayEnd - dayStart) * 60;
    const currentDayMinutes = Math.max(0, Math.min((currentHour - dayStart) * 60 + currentMinutes, totalDayMinutes));
    return (currentDayMinutes / totalDayMinutes) * 100;
  }

  /**
   * Obtenir le statut d'une présence
   */
  getStatut(element: any): string {
    if (!element.heure_entree) return 'absent';
    if (element.heure_sortie) return 'termine';
    if (element.debut_pause && !element.fin_pause) return 'en_pause';
    if (element.fin_pause && !element.heure_sortie) return 'apres_pause';
    if (element.heure_entree && !element.debut_pause) return 'en_cours';
    return 'inconnu';
  }

  /**
   * Obtenir la classe CSS du badge selon le statut
   */
  getStatutClass(element: any): string {
    const statut = this.getStatut(element);
    const classes: any = {
      absent: 'badge-danger',
      termine: 'badge-success',
      en_pause: 'badge-warning',
      apres_pause: 'badge-info',
      en_cours: 'badge-primary',
    };
    return classes[statut] || 'badge-secondary';
  }

  /**
   * Obtenir le libellé du statut
   */
  getStatutLabel(element: any): string {
    const statut = this.getStatut(element);
    const labels: any = {
      absent: 'Absent',
      termine: 'Terminé',
      en_pause: 'En pause',
      apres_pause: 'Après pause',
      en_cours: 'En travail',
    };
    return labels[statut] || 'Inconnu';
  }

  /**
   * Réinitialiser les filtres et revenir à today
   */
  resetFilters(): void {
    const today = new Date().toISOString().split('T')[0];
    this.filterForm.patchValue({
      date_debut: today,
      date_fin: null,
      employee_id: null,
    });
    this.isFilterMode = false;
    this.quickSearchTerm = '';
    this.selectedEmployeeFilter = null;
    this.dataSource.filter = '';
    this.loadPresenceToday();
  }

  /**
   * Obtenir le motif de départ anticipé
   */
  getMotifLabel(element: any): string {
    if (!element.motif) return '—';

    const motifLabels: { [key: string]: string } = {
      rdv_medical: 'RDV Médical',
      urgence_familiale: 'Urgence familiale',
      autorisation: 'Autorisation',
      maladie: 'Maladie',
      autre: 'Autre',
    };

    const label = motifLabels[element.motif] || element.motif;
    return element.motif ? `${element.motif}` : label;
  }

  /**
   * Vérifier si le départ était anticipé
   */
  isDepartAnticipe(element: any): boolean {
    return !!element.motif;
  }

  /**
   * Appliquer le filtre de recherche rapide
   */
  applyFilter(event: Event): void {
    this.quickSearchTerm = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.applyAllFilters();
  }

  /**
   * Export to Excel
   */
  exportToExcel(): void {
    const data = this.dataSource.filteredData as any[];
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    // Transform data for export
    const exportData = data.map((item) => ({
      ...item,
      employe_nom: `${item.employee?.prenom || ''} ${
        item.employee?.nom || ''
      }`.trim(),
      employe_code: item.employee?.code_employee || 'N/A',
      dept_nom: item.departement?.libelle || 'Non affecté',
      fonction_nom: item.fonction?.libelle || 'Aucune',
      statut_label: this.getStatutLabel(item),
      motif_label: this.getMotifLabel(item),
    }));

    this.exportService.exportToExcel({
      filename: 'liste_presences',
      title: 'Liste des Présences',
      columns: [
        { header: 'Code', key: 'employe_code', width: 12 },
        { header: 'Prénom', key: 'employee.prenom', width: 15 },
        { header: 'Nom', key: 'employee.nom', width: 15 },
        { header: 'Email', key: 'employee.email', width: 25 },
        { header: 'Département', key: 'dept_nom', width: 20 },
        { header: 'Fonction', key: 'fonction_nom', width: 20 },
        { header: 'Arrivée', key: 'heure_entree', width: 12 },
        { header: 'Début Pause', key: 'debut_pause', width: 12 },
        { header: 'Fin Pause', key: 'fin_pause', width: 12 },
        { header: 'Départ', key: 'heure_sortie', width: 12 },
        { header: 'Motif Départ', key: 'motif_label', width: 25 },
        { header: 'Statut', key: 'statut_label', width: 15 },
      ],
      data: exportData,
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  /**
   * Export to PDF
   */
  exportToPDF(): void {
    const data = this.dataSource.filteredData as any[];
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    // Transform data for PDF
    const pdfData = data.map((item) => ({
      ...item,
      employe_nom: `${item.employee?.prenom || ''} ${
        item.employee?.nom || ''
      }`.trim(),
      employe_code: item.employee?.code_employee || 'N/A',
      dept_nom: item.departement?.libelle || '-',
      statut_label: this.getStatutLabel(item),
      motif_label: this.getMotifLabel(item),
    }));

    const dateRange = this.filterForm.get('date_fin')?.value
      ? `Du ${this.filterForm.get('date_debut')?.value} au ${
          this.filterForm.get('date_fin')?.value
        }`
      : `Date: ${this.filterForm.get('date_debut')?.value}`;

    this.exportService.exportToPDF({
      filename: 'liste_presences',
      title: 'RAPPORT DE PRÉSENCES',
      subtitle: `${dateRange} | Total: ${data.length} employé(s) | Présents: ${this.stats.presents} | Absents: ${this.stats.absents}`,
      orientation: 'landscape',
      columns: [
        { header: 'Code', key: 'employe_code', width: 10 },
        { header: 'Employé', key: 'employe_nom', width: 20 },
        { header: 'Département', key: 'dept_nom', width: 15 },
        { header: 'Arrivée', key: 'heure_entree', width: 10 },
        { header: 'Déb. Pause', key: 'debut_pause', width: 10 },
        { header: 'Fin Pause', key: 'fin_pause', width: 10 },
        { header: 'Départ', key: 'heure_sortie', width: 10 },
        { header: 'Motif', key: 'motif_label', width: 18 },
        { header: 'Statut', key: 'statut_label', width: 10 },
      ],
      data: pdfData,
    });

    this.toastr.success('Export PDF effectué avec succès');
  }

  /**
   * Imprimer
   */
  print(): void {
    printFacture();
  }

  // ============================================
  // EXPORT PANEL METHODS
  // ============================================

  toggleExportPanel(): void {
    this.showExportPanel = !this.showExportPanel;
  }

  toggleAllColumns(checked: boolean): void {
    this.exportColumns.forEach(col => col.checked = checked);
  }

  getSelectedColumnsCount(): number {
    return this.exportColumns.filter(col => col.checked).length;
  }

  /**
   * Export avec colonnes sélectionnées
   */
  exportWithSelectedColumns(format: 'excel' | 'pdf'): void {
    const selectedCols = this.exportColumns.filter(col => col.checked);
    if (selectedCols.length === 0) {
      this.toastr.warning('Veuillez sélectionner au moins une colonne');
      return;
    }

    const data = this.dataSource.filteredData as any[];
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    if (format === 'excel') {
      this.generateExcelWithColumns(data, selectedCols);
    } else {
      this.generatePDFWithColumns(data, selectedCols);
    }
  }

  /**
   * Génération Excel avec colonnes sélectionnées
   */
  generateExcelWithColumns(data: any[], columns: any[]): void {
    const headers = columns.map(col => col.label).join(';');
    const rows = data.map((item, index) => {
      return columns.map(col => {
        const value = this.getExportColumnValue(item, col.key, index);
        return `"${String(value).replace(/"/g, '""')}"`;
      }).join(';');
    }).join('\n');

    const csvContent = '\uFEFF' + headers + '\n' + rows;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().split('T')[0];

    link.href = url;
    link.download = `presences_${today}.csv`;
    link.click();

    window.URL.revokeObjectURL(url);
    this.toastr.success('Export Excel généré avec succès');
    this.showExportPanel = false;
  }

  /**
   * Génération PDF avec colonnes sélectionnées
   */
  generatePDFWithColumns(data: any[], columns: any[]): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error("Impossible d'ouvrir la fenêtre d'impression");
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });

    const isLandscape = this.exportOrientation === 'landscape';
    const pageSize = isLandscape ? 'A4 landscape' : 'A4 portrait';

    const headers = columns.map(col => `<th>${col.label}</th>`).join('');
    const rows = data.map((item, index) => {
      const cells = columns.map(col => `<td>${this.getExportColumnValue(item, col.key, index)}</td>`).join('');
      return `<tr>${cells}</tr>`;
    }).join('');

    const dateRange = this.filterForm.get('date_fin')?.value
      ? `Du ${this.filterForm.get('date_debut')?.value} au ${this.filterForm.get('date_fin')?.value}`
      : `Date: ${this.filterForm.get('date_debut')?.value}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Rapport de Présences</title>
        <style>
          @page { size: ${pageSize}; margin: 15mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #333; }
          .header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #035397; }
          .header h1 { color: #1e293b; font-size: 24px; margin-bottom: 5px; }
          .header p { color: #64748b; font-size: 14px; }
          .guinea-line { height: 4px; background: linear-gradient(90deg, #ce1126 33.33%, #fcd116 33.33%, #fcd116 66.66%, #009460 66.66%); margin: 15px 0; border-radius: 2px; }
          .stats { display: flex; justify-content: center; gap: 30px; margin-bottom: 25px; flex-wrap: wrap; }
          .stat-item { text-align: center; padding: 10px 20px; background: #f8fafc; border-radius: 8px; }
          .stat-value { font-size: 20px; font-weight: 700; color: #035397; }
          .stat-label { font-size: 11px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; font-size: ${isLandscape ? '10px' : '11px'}; }
          th { background: #035397; color: white; padding: 10px 6px; text-align: left; font-weight: 600; }
          td { padding: 8px 6px; border-bottom: 1px solid #e2e8f0; }
          tr:nth-child(even) { background: #f8fafc; }
          .footer { margin-top: 30px; text-align: center; font-size: 11px; color: #94a3b8; padding-top: 15px; border-top: 1px solid #e2e8f0; }
          @media print {
            body { padding: 10px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>RAPPORT DE PRÉSENCES</h1>
          <p>${dateRange}</p>
        </div>
        <div class="guinea-line"></div>
        <div class="stats">
          <div class="stat-item">
            <div class="stat-value">${this.stats.total}</div>
            <div class="stat-label">Total</div>
          </div>
          <div class="stat-item">
            <div class="stat-value" style="color: #4caf50;">${this.stats.presents}</div>
            <div class="stat-label">Présents</div>
          </div>
          <div class="stat-item">
            <div class="stat-value" style="color: #f44336;">${this.stats.absents}</div>
            <div class="stat-label">Absents</div>
          </div>
          <div class="stat-item">
            <div class="stat-value" style="color: #03a9f4;">${this.stats.taux_presence}%</div>
            <div class="stat-label">Taux présence</div>
          </div>
        </div>
        <table>
          <thead><tr>${headers}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="footer">
          Document généré automatiquement - SGRH | ${today}
        </div>
        <script>
          window.onload = function() {
            window.print();
          };
          window.onafterprint = function() {
            window.close();
          };
          // Fallback pour fermer l'onglet
          window.addEventListener('focus', function() {
            setTimeout(function() {
              window.close();
            }, 500);
          });
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();

    this.toastr.success('Export PDF généré avec succès');
    this.showExportPanel = false;
  }

  /**
   * Obtenir la valeur d'une colonne pour l'export
   */
  getExportColumnValue(item: any, key: string, index: number): string {
    switch (key) {
      case 'no': return String(index + 1);
      case 'code_employee': return item.employee?.code_employee || 'N/A';
      case 'prenom': return item.employee?.prenom || '-';
      case 'nom': return item.employee?.nom || '-';
      case 'departement': return item.departement?.libelle || 'Non affecté';
      case 'fonction': return item.fonction?.libelle || '-';
      case 'heure_entree': return item.heure_entree || '-';
      case 'debut_pause': return item.debut_pause || '-';
      case 'fin_pause': return item.fin_pause || '-';
      case 'heure_sortie': return item.heure_sortie || '-';
      case 'motif': return this.getMotifLabel(item);
      case 'statut': return this.getStatutLabel(item);
      default: return '-';
    }
  }

  // ============================================
  // FULLSCREEN
  // ============================================

  toggleFullscreen(): void {
    this.isFullscreen = !this.isFullscreen;

    if (this.isFullscreen) {
      document.body.classList.add('fullscreen-active');
    } else {
      document.body.classList.remove('fullscreen-active');
    }
  }

  exitFullscreen(): void {
    this.isFullscreen = false;
    document.body.classList.remove('fullscreen-active');
  }

  // ============================================
  // DIALOG PRÉSENCES DU JOUR
  // ============================================

  openTodayDialog(): void {
    this.showTodayDialog = true;
    document.body.style.overflow = 'hidden';
  }

  closeTodayDialog(): void {
    this.showTodayDialog = false;
    document.body.style.overflow = '';
  }

  // ============================================
  // CHART FULLSCREEN
  // ============================================

  toggleChartFullscreen(): void {
    this.isChartFullscreen = !this.isChartFullscreen;
    if (this.isChartFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }

  exitChartFullscreen(): void {
    this.isChartFullscreen = false;
    document.body.style.overflow = '';
  }

  /**
   * Export chart to PDF in landscape format
   */
  exportChartToPDF(): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error("Impossible d'ouvrir la fenêtre d'impression");
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    const dateFilter = this.filterForm.get('date_debut')?.value || today;

    // Generate employee rows HTML
    const employeeRows = this.employeeProgressData.map((emp, index) => {
      // Generate segments HTML
      const segmentsHtml = emp.segments.map((seg: any) => {
        let bgColor = '#e2e8f0';
        if (seg.type === 'working') bgColor = '#6366f1';
        if (seg.type === 'complete') bgColor = '#10b981';
        if (seg.type === 'pause') bgColor = '#f59e0b';
        if (seg.type === 'overtime') bgColor = '#f97316';

        return `<div style="position: absolute; left: ${seg.start}%; width: ${seg.end - seg.start}%; height: 100%; background: ${bgColor}; border-radius: 3px;"></div>`;
      }).join('');

      // Status colors
      const statusColors: { [key: string]: { bg: string; color: string } } = {
        complete: { bg: '#dcfce7', color: '#16a34a' },
        working: { bg: '#e0e7ff', color: '#4f46e5' },
        pause: { bg: '#fef3c7', color: '#d97706' },
        overtime: { bg: '#ffedd5', color: '#ea580c' },
        absent: { bg: '#fee2e2', color: '#dc2626' },
        'absent-over': { bg: '#fecaca', color: '#b91c1c' },
      };

      const statusStyle = statusColors[emp.statusClass] || { bg: '#f3f4f6', color: '#6b7280' };

      return `
        <div class="emp-row" style="display: flex; align-items: center; gap: 12px; padding: 10px 15px; background: ${index % 2 === 0 ? '#f8fafc' : 'white'}; border-bottom: 1px solid #e2e8f0;">
          <div class="emp-info" style="width: 200px; display: flex; align-items: center; gap: 10px;">
            <div class="avatar" style="width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #6366f1, #8b5cf6); display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 12px;">
              ${emp.name.split(' ').map((n: string) => n.charAt(0)).join('').toUpperCase().slice(0, 2)}
            </div>
            <div style="flex: 1; min-width: 0;">
              <div style="font-weight: 600; font-size: 11px; color: #1e293b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${emp.name}</div>
              <div style="font-size: 9px; color: #64748b;">${emp.code}</div>
            </div>
          </div>
          <div class="times" style="width: 100px; display: flex; gap: 8px; font-size: 9px;">
            ${emp.heureEntree ? `<span style="display: flex; align-items: center; gap: 2px; color: #16a34a;">⬤ ${emp.heureEntree}</span>` : ''}
            ${emp.heureSortie ? `<span style="display: flex; align-items: center; gap: 2px; color: #dc2626;">⬤ ${emp.heureSortie}</span>` : ''}
          </div>
          <div class="progress-bar" style="flex: 1; height: 24px; background: #1e293b; border-radius: 4px; position: relative; overflow: hidden;">
            ${segmentsHtml}
          </div>
          <div class="status" style="width: 80px;">
            <span style="display: inline-block; padding: 4px 10px; background: ${statusStyle.bg}; color: ${statusStyle.color}; font-size: 10px; font-weight: 600; border-radius: 12px; white-space: nowrap;">
              ${emp.statusLabel}
            </span>
          </div>
        </div>
      `;
    }).join('');

    // Generate time scale marks
    const timeMarks = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(h => {
      const left = ((h - 8) / 12) * 100;
      return `<span style="position: absolute; left: ${left}%; transform: translateX(-50%); font-size: 9px; color: #64748b; font-weight: 500;">${h}h</span>`;
    }).join('');

    const currentTimePos = this.getCurrentTimePosition();

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Graphique des Pointages du Jour</title>
        <style>
          @page {
            size: A4 landscape;
            margin: 10mm 12mm;
          }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
            color: #1e293b;
            background: white;
            font-size: 11px;
            line-height: 1.4;
          }

          .container {
            max-width: 100%;
            padding: 0;
          }

          /* Header */
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            padding-bottom: 15px;
            border-bottom: 3px solid #6366f1;
            margin-bottom: 15px;
          }
          .header-left {
            display: flex;
            align-items: center;
            gap: 12px;
          }
          .header-icon {
            width: 45px;
            height: 45px;
            background: linear-gradient(135deg, #6366f1, #8b5cf6);
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 20px;
          }
          .header-text h1 {
            font-size: 20px;
            font-weight: 700;
            color: #1e293b;
            margin: 0;
          }
          .header-text p {
            font-size: 11px;
            color: #64748b;
            margin: 3px 0 0;
          }
          .header-right {
            text-align: right;
          }
          .date-badge {
            display: inline-block;
            padding: 6px 14px;
            background: #f1f5f9;
            border-radius: 20px;
            font-weight: 600;
            color: #475569;
            font-size: 11px;
          }
          .stats-row {
            display: flex;
            gap: 10px;
            margin-top: 8px;
          }
          .stat-badge {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 4px 10px;
            border-radius: 15px;
            font-size: 10px;
            font-weight: 600;
          }
          .stat-badge.success { background: #dcfce7; color: #16a34a; }
          .stat-badge.primary { background: #e0e7ff; color: #4f46e5; }
          .stat-badge.warning { background: #fef3c7; color: #d97706; }
          .stat-badge.danger { background: #fee2e2; color: #dc2626; }

          /* Guinea Line */
          .guinea-line {
            height: 4px;
            background: linear-gradient(90deg, #ce1126 33.33%, #fcd116 33.33%, #fcd116 66.66%, #009460 66.66%);
            border-radius: 2px;
            margin-bottom: 15px;
          }

          /* Legend */
          .legend {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 10px 15px;
            background: #f8fafc;
            border-radius: 8px;
            margin-bottom: 12px;
            border: 1px solid #e2e8f0;
          }
          .legend-items {
            display: flex;
            gap: 20px;
          }
          .legend-item {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 10px;
            color: #475569;
          }
          .legend-color {
            width: 14px;
            height: 14px;
            border-radius: 3px;
          }
          .legend-color.success { background: #10b981; }
          .legend-color.primary { background: #6366f1; }
          .legend-color.warning { background: #f59e0b; }
          .legend-color.overtime { background: #f97316; }
          .legend-color.absent { background: #ef4444; }
          .time-info {
            font-size: 10px;
            color: #64748b;
          }

          /* Time Scale */
          .time-scale-row {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 0 15px;
            margin-bottom: 8px;
          }
          .time-space { width: 200px; }
          .times-space { width: 100px; }
          .time-scale {
            flex: 1;
            height: 20px;
            position: relative;
          }
          .status-space { width: 80px; }
          .current-time-line {
            position: absolute;
            left: ${currentTimePos}%;
            top: 0;
            bottom: -500px;
            width: 2px;
            background: #ef4444;
            z-index: 10;
          }
          .current-time-line::before {
            content: 'Maintenant';
            position: absolute;
            top: -2px;
            left: 50%;
            transform: translateX(-50%);
            font-size: 8px;
            color: #ef4444;
            font-weight: 600;
            white-space: nowrap;
            background: white;
            padding: 1px 4px;
            border-radius: 3px;
          }

          /* Employee Rows */
          .employees-container {
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            overflow: hidden;
          }

          /* Footer */
          .footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 15px;
            padding-top: 12px;
            border-top: 1px solid #e2e8f0;
          }
          .footer-stats {
            display: flex;
            gap: 15px;
            font-size: 11px;
            color: #475569;
          }
          .footer-stats strong {
            color: #1e293b;
          }
          .footer-right {
            font-size: 9px;
            color: #94a3b8;
          }
          .confidential {
            color: #dc2626;
            font-weight: 700;
            font-size: 9px;
            margin-top: 4px;
            text-transform: uppercase;
          }

          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <!-- Header -->
          <div class="header">
            <div class="header-left">
              <div class="header-icon">📊</div>
              <div class="header-text">
                <h1>Statut des Pointages du Jour</h1>
                <p>Progression de chaque employé avec les états de pointage</p>
              </div>
            </div>
            <div class="header-right">
              <div class="date-badge">📅 ${dateFilter}</div>
              <div class="stats-row">
                <span class="stat-badge success">✓ ${this.stats.termines} Terminés</span>
                <span class="stat-badge primary">▶ ${this.stats.en_cours} En cours</span>
                <span class="stat-badge warning">⏸ ${this.stats.en_pause} En pause</span>
                <span class="stat-badge danger">✕ ${this.stats.absents} Absents</span>
              </div>
            </div>
          </div>

          <div class="guinea-line"></div>

          <!-- Legend -->
          <div class="legend">
            <div class="legend-items">
              <div class="legend-item">
                <span class="legend-color success"></span>
                <span>Journée complète</span>
              </div>
              <div class="legend-item">
                <span class="legend-color primary"></span>
                <span>En travail</span>
              </div>
              <div class="legend-item">
                <span class="legend-color warning"></span>
                <span>En pause</span>
              </div>
              <div class="legend-item">
                <span class="legend-color overtime"></span>
                <span>Dépassé</span>
              </div>
              <div class="legend-item">
                <span class="legend-color absent"></span>
                <span>Absent</span>
              </div>
            </div>
            <div class="time-info">
              🕐 Horaires de travail: 08h00 - 20h00
            </div>
          </div>

          <!-- Time Scale -->
          <div class="time-scale-row">
            <div class="time-space"></div>
            <div class="times-space"></div>
            <div class="time-scale" style="position: relative;">
              ${timeMarks}
              <div class="current-time-line"></div>
            </div>
            <div class="status-space"></div>
          </div>

          <!-- Employees -->
          <div class="employees-container">
            ${employeeRows}
          </div>

          <!-- Footer -->
          <div class="footer">
            <div class="footer-stats">
              <span><strong>${this.stats.total}</strong> employés au total</span>
              <span>|</span>
              <span><strong>${this.stats.taux_presence}%</strong> de présence</span>
              <span>|</span>
              <span><strong>${this.stats.presents}</strong> présents</span>
            </div>
            <div class="footer-right">
              <div>Document généré le ${today} - SGRH</div>
              <div class="confidential">Document confidentiel - Usage RH</div>
            </div>
          </div>
        </div>

        <script>
          window.onload = function() { window.print(); };
          window.onafterprint = function() { window.close(); };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    this.toastr.success('Export PDF du graphique généré');
  }
}
