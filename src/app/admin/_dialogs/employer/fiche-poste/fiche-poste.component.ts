import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';

declare var google: any;

@Component({
  selector: 'app-fiche-poste',
  imports: [SHARED_IMPORTS],
  templateUrl: './fiche-poste.component.html',
  styleUrl: './fiche-poste.component.scss',
})
export class FichePosteComponent {
  employee: any = null;
  listePointages: any[] = [];
  listeOperations: any[] = [];

  constructor(
    private service: PublicServiceService,
    @Inject(MAT_DIALOG_DATA) public data: { id: number } // 🔥 récupération de l'id
  ) {}

  ngOnInit(): void {
    // Charger la lib Google Charts
    google.charts.load('current', { packages: ['corechart'] });

    if (this.data?.id) {
      this.loadEmployee(this.data.id);
      this.loadOperations(this.data.id);
    }
  }

  /**
   * 🔹 Charger l’employé via l’ID reçu du dialog
   */
  loadEmployee(id: number): void {
    this.service.getInURL('rh', 'employees', id).subscribe({
      next: (res: any) => {
        console.log('RESPONSE : ', res.data);
        this.employee = res.data;
        // Attendre le rendu HTML avant de dessiner les graphiques
        setTimeout(() => {
          google.charts.setOnLoadCallback(() => this.drawCharts());
        }, 300);
      },
      error: (err) => console.error('Erreur chargement employé', err),
    });
  }

  /**
   * 🔹 Charger les opérations associées à l’employé
   */
  loadOperations(id: number): void {
    // this.service.getInURL('operations', id.toString(), '').subscribe({
    //   next: (res: any) => {
    //     this.listeOperations = res.data || [];
    //   },
    //   error: (err) => console.error('Erreur chargement opérations', err),
    // });
  }

  /**
   * 🔹 Charger les pointages de l’employé
   */
  loadPointages(id: number): void {
    this.service.getInURL('pointage', 'employee', id).subscribe({
      next: (res: any) => {
        this.listePointages = res.data || [];
      },
      error: (err) => console.error('Erreur chargement pointages', err),
    });
  }

  /**
   * 🔹 Dessiner tous les graphiques
   */
  drawCharts(): void {
    this.drawPerfChart();
    this.drawSalaireChart();
    this.drawPresenceChart();
  }

  drawPerfChart(): void {
    const container = document.getElementById('perfChart');
    if (!container) return;

    const data = google.visualization.arrayToDataTable([
      ['Mois', 'Performance (%)'],
      ['Janv', 85],
      ['Fév', 92],
      ['Mars', 78],
      ['Avr', 88],
      ['Mai', 95],
    ]);

    const options = {
      title: 'Performance mensuelle',
      colors: ['#035397'],
      legend: { position: 'bottom' },
      backgroundColor: 'transparent',
    };

    const chart = new google.visualization.ColumnChart(container);
    chart.draw(data, options);
  }

  drawSalaireChart(): void {
    const container = document.getElementById('salaireChart');
    if (!container) return;

    const data = google.visualization.arrayToDataTable([
      ['Mois', 'Salaire (GNF)'],
      ['Janv', 3000000],
      ['Fév', 3100000],
      ['Mars', 3200000],
      ['Avr', 3150000],
      ['Mai', 3400000],
    ]);

    const options = {
      title: 'Évolution des salaires',
      curveType: 'function',
      colors: ['#FFAA4C'],
      legend: { position: 'bottom' },
      backgroundColor: 'transparent',
    };

    const chart = new google.visualization.LineChart(container);
    chart.draw(data, options);
  }

  drawPresenceChart(): void {
    const container = document.getElementById('presenceChart');
    if (!container) return;

    const data = google.visualization.arrayToDataTable([
      ['Type', 'Jours'],
      ['Présent', 22],
      ['Absent', 3],
      ['En congé', 2],
    ]);

    const options = {
      title: 'Présence du mois',
      pieHole: 0.4,
      colors: ['#001E6C', '#FF4C4C', '#5089C6'],
      backgroundColor: 'transparent',
    };

    const chart = new google.visualization.PieChart(container);
    chart.draw(data, options);
  }

  openAddPresence(): void {
    console.log('Ajout manuel de présence');
  }
}
