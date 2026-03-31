import { Component } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatDialog } from '@angular/material/dialog';
import { ScanBadgeComponent } from '../../../_dialogs/scan-badge/scan-badge.component';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
declare var google: any;

@Component({
  selector: 'app-reviews',
  imports: [SHARED_IMPORTS],
  templateUrl: './reviews.component.html',
  styleUrl: './reviews.component.scss',
})
export class ReviewsComponent {
  codeP: string = 'EMP-2025-001';
  loading = false;

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  // Scan via caméra
  ouvrirScan(): void {
    const dialogRef = this.dialog.open(ScanBadgeComponent, {
      width: '500px',
      panelClass: 'camera-dialog',
    });

    dialogRef.componentInstance.codeScanned.subscribe((code: string) => {
      this.codeP = code;
      this.rechercherProfil();
      dialogRef.close();
    });
  }

  // Chargement du profil via saisie manuelle
  rechercherProfil(code?: string): void {
    if (!this.codeP) return;
    // 👉 Ici tu pourras appeler ton service pour charger le profil
  }

  personnel = {
    photo:
      'https://cdn.vectorstock.com/i/500p/43/98/default-avatar-photo-placeholder-icon-grey-vector-38594398.jpg',
    prenom: 'Aissatou',
    nom: 'Diallo',
    poste: 'Développeur Fullstack',
    departement: 'Informatique',
    matricule: 'EMP-2025-001',
    dateEmbauche: '12/01/2021',
    email: 'aissatou.diallo@betelcom.com',
    telephone: '+224 620 00 00 00',
  };

  activities = [
    {
      date: '2025-08-01',
      type: 'Projet',
      details: 'Livraison Module RH',
      score: '90%',
    },
    {
      date: '2025-07-20',
      type: 'Formation',
      details: 'Angular avancé',
      score: '95%',
    },
    {
      date: '2025-07-10',
      type: 'Mission',
      details: 'Audit sécurité IT',
      score: '85%',
    },
  ];

  ngAfterViewInit() {
    this.loadGoogleCharts();
  }

  loadGoogleCharts() {
    google.charts.load('current', { packages: ['corechart', 'bar'] });
    google.charts.setOnLoadCallback(() => {
      this.drawPresenceChart();
      this.drawPerformanceLine();
      this.drawDeptContribution();
      this.drawSkillsRadar();
    });
  }

  // Graph 1 : Présence
  drawPresenceChart() {
    const data = google.visualization.arrayToDataTable([
      ['Statut', 'Jours'],
      ['Présent', 220],
      ['Congé', 25],
      ['Absent', 10],
    ]);
    const chart = new google.visualization.PieChart(
      document.getElementById('presenceChart')
    );
    chart.draw(data, { title: 'Présence annuelle', pieHole: 0.4 });
  }

  // Graph 2 : Performance Line
  drawPerformanceLine() {
    const data = google.visualization.arrayToDataTable([
      ['Mois', 'Score'],
      ['Jan', 80],
      ['Fév', 82],
      ['Mar', 78],
      ['Avr', 90],
      ['Mai', 85],
      ['Juin', 92],
      ['Juil', 87],
    ]);
    const chart = new google.visualization.LineChart(
      document.getElementById('performanceLine')
    );
    chart.draw(data, {
      title: 'Évolution des performances (%)',
      curveType: 'function',
      legend: { position: 'bottom' },
    });
  }

  // Graph 3 : Contribution par projet
  drawDeptContribution() {
    const data = google.visualization.arrayToDataTable([
      ['Projet', 'Contribution (%)'],
      ['SGRH', 40],
      ['Cantine scolaire', 25],
      ['Infra IT', 20],
      ['Support', 15],
    ]);
    const chart = new google.visualization.BarChart(
      document.getElementById('deptContribution')
    );
    chart.draw(data, { title: 'Contribution aux projets' });
  }

  // Graph 4 : Compétences
  drawSkillsRadar() {
    const data = google.visualization.arrayToDataTable([
      ['Compétence', 'Niveau'],
      ['Angular', 90],
      ['NodeJS', 75],
      ['MySQL', 80],
      ['DevOps', 70],
      ['Communication', 85],
    ]);
    const chart = new google.visualization.ColumnChart(
      document.getElementById('skillsRadar')
    );
    chart.draw(data, { title: 'Compétences techniques & soft skills' });
  }
}
