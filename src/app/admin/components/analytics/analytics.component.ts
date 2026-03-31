import { Component, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
declare var google: any;

type PeriodKey = '7J' | '30J' | '90J' | '12M';

interface Activity {
  date: string;
  employe: string;
  type:
    | 'Embauche'
    | 'Départ'
    | 'Promotion'
    | 'Sanction'
    | 'Congé'
    | 'Retour'
    | 'Contrat';
  details: string;
  departement: string;
}

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './analytics.component.html',
  styleUrls: ['./analytics.component.scss'],
})
export class AnalyticsComponent implements OnInit {
  // KPIs
  total = 128;
  presents = 115;
  enConge = 8;
  absents = 5;

  kpiOnLeave = 14;
  kpiHiresQtr = 9;
  kpiTurnoverRate = 11;
  kpiFemaleRatio = 42;
  kpiAvgAge = 34;
  kpiAvgTenure = 3.2;

  // Activités
  displayedColumns = ['date', 'employe', 'type', 'details', 'departement'];
  activities: Activity[] = [
    {
      date: '10/08/2025',
      employe: 'Mamadou Camara',
      type: 'Promotion',
      details: 'Designer → Senior Designer',
      departement: 'Communication',
    },
    {
      date: '08/08/2025',
      employe: 'Fatou Diallo',
      type: 'Retour',
      details: 'Retour congé maladie',
      departement: 'Ventes',
    },
    {
      date: '05/08/2025',
      employe: 'Alpha Barry',
      type: 'Embauche',
      details: 'Développeur Full-Stack',
      departement: 'Informatique',
    },
    {
      date: '01/08/2025',
      employe: 'Aissatou Bah',
      type: 'Contrat',
      details: 'Renouvellement CDD (12 mois)',
      departement: 'RH',
    },
    {
      date: '28/07/2025',
      employe: 'Ibrahima Touré',
      type: 'Congé',
      details: 'Congé annuel (15 jours)',
      departement: 'Finance',
    },
    {
      date: '20/07/2025',
      employe: 'Binta Keïta',
      type: 'Départ',
      details: 'Fin de contrat',
      departement: 'Opérations',
    },
  ];

  ngOnInit() {
    this.loadGoogleCharts();
  }

  loadGoogleCharts() {
    google.charts.load('current', { packages: ['corechart'] });
    google.charts.setOnLoadCallback(() => {
      this.drawHeadcountLine();
      this.drawDeptBar();
      this.drawContractDonut();
      this.drawAttendanceStacked();
      this.drawPayrollArea();
      this.drawGenderPie();
      this.drawLeaveBar();
    });
  }

  // --- Graphiques ---

  drawHeadcountLine() {
    const data = google.visualization.arrayToDataTable([
      ['Mois', 'Effectif'],
      ['Jan', 100],
      ['Fév', 105],
      ['Mar', 110],
      ['Avr', 120],
      ['Mai', 125],
      ['Juin', 130],
      ['Juil', 128],
    ]);

    const options = {
      title: 'Évolution de l’effectif',
      legend: { position: 'bottom' },
      curveType: 'function',
      colors: ['#5089C6'],
      height: 280,
      chartArea: { left: 50, right: 20, width: '85%', height: '70%' },
    };

    const chart = new google.visualization.LineChart(
      document.getElementById('headcountLine')
    );
    chart.draw(data, options);
  }

  drawDeptBar() {
    const data = google.visualization.arrayToDataTable([
      ['Département', 'Employés'],
      ['Informatique', 28],
      ['Ventes', 22],
      ['RH', 12],
      ['Finance', 16],
      ['Opérations', 30],
      ['Communication', 20],
    ]);

    const options = {
      title: 'Répartition par département',
      legend: 'none',
      colors: ['#001E6C'],
      height: 280,
      chartArea: { left: 60, right: 20, width: '85%', height: '70%' },
    };

    const chart = new google.visualization.ColumnChart(
      document.getElementById('deptBar')
    );
    chart.draw(data, options);
  }

  drawContractDonut() {
    const data = google.visualization.arrayToDataTable([
      ['Type', 'Nombre'],
      ['CDI', 72],
      ['CDD', 34],
      ['Stage', 12],
      ['Consultant', 10],
    ]);

    const options = {
      title: 'Types de contrats',
      pieHole: 0.5,
      legend: { position: 'right' },
      colors: ['#035397', '#FFAA4C', '#2575fc', '#2E7D32'],
      height: 280,
      chartArea: { left: 20, right: 20, width: '90%', height: '80%' },
    };

    const chart = new google.visualization.PieChart(
      document.getElementById('contractDonut')
    );
    chart.draw(data, options);
  }

  drawAttendanceStacked() {
    const data = google.visualization.arrayToDataTable([
      ['Jour', 'Présents', 'Retards', 'Absents'],
      ['Lun', 90, 6, 4],
      ['Mar', 92, 5, 3],
      ['Mer', 88, 7, 5],
      ['Jeu', 95, 4, 1],
      ['Ven', 93, 6, 3],
    ]);

    const options = {
      title: 'Présences hebdomadaires',
      isStacked: true,
      legend: { position: 'bottom' },
      colors: ['#198754', '#ffc107', '#dc3545'],
      height: 280,
      chartArea: { left: 60, right: 20, width: '85%', height: '70%' },
    };

    const chart = new google.visualization.ColumnChart(
      document.getElementById('attendanceStacked')
    );
    chart.draw(data, options);
  }

  drawPayrollArea() {
    const data = google.visualization.arrayToDataTable([
      ['Mois', 'Masse Salariale (GNF)'],
      ['Jan', 680000000],
      ['Fév', 692000000],
      ['Mar', 705000000],
      ['Avr', 710000000],
      ['Mai', 720000000],
      ['Juin', 735000000],
      ['Juil', 750000000],
    ]);

    const options = {
      title: 'Évolution de la masse salariale',
      legend: { position: 'bottom' },
      colors: ['#FFAA4C'],
      height: 280,
      chartArea: { left: 60, right: 20, width: '85%', height: '70%' },
    };

    const chart = new google.visualization.AreaChart(
      document.getElementById('payrollArea')
    );
    chart.draw(data, options);
  }

  drawGenderPie() {
    const data = google.visualization.arrayToDataTable([
      ['Genre', 'Pourcentage'],
      ['Femmes', 42],
      ['Hommes', 58],
    ]);

    const options = {
      title: 'Répartition Hommes / Femmes',
      legend: { position: 'right' },
      colors: ['#E91E63', '#3F51B5'],
      height: 280,
      chartArea: { left: 20, right: 20, width: '90%', height: '80%' },
    };

    const chart = new google.visualization.PieChart(
      document.getElementById('genderPie')
    );
    chart.draw(data, options);
  }

  drawLeaveBar() {
    const data = google.visualization.arrayToDataTable([
      ['Type de Congé', 'Demandes'],
      ['Annuel', 46],
      ['Maladie', 18],
      ['Maternité/Paternité', 6],
      ['Sans solde', 5],
      ['Exceptionnel', 3],
    ]);

    const options = {
      title: 'Demandes de congés par type',
      legend: 'none',
      colors: ['#2575fc'],
      height: 280,
      chartArea: { left: 60, right: 20, width: '85%', height: '70%' },
    };

    const chart = new google.visualization.ColumnChart(
      document.getElementById('leaveBar')
    );
    chart.draw(data, options);
  }
}
