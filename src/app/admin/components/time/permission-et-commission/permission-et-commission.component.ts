import {
  Component,
  ViewChild,
  OnInit,
  OnDestroy,
  AfterViewInit,
} from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { Subscription, interval } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { AddPermissionComponent } from '../../../_dialogs/add-permission/add-permission.component';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

interface CommissionStats {
  total: number;
  enCours: number;
  terminees: number;
  nonCommencees: number;
  depassement: number;
}

@Component({
  selector: 'app-permission-et-commission',
  imports: [SHARED_IMPORTS],
  templateUrl: './permission-et-commission.component.html',
  styleUrl: './permission-et-commission.component.scss',
})
export class PermissionEtCommissionComponent
  implements OnInit, OnDestroy, AfterViewInit
{
  defaultPhoto =
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQke85O3xQPfUuATygB-kvhAZh7JY2oGxrLdJjtpBcZjJVx65RwhdqpUpni0q5T9S608mE&usqp=CAU';

  dataSource = new MatTableDataSource<any>([]);
  displayedColumns: string[] = [
    'employe',
    'heure_depart',
    'heure_retour',
    'temps_prevu',
    'temps_restant',
    'motif',
    'statut',
    'action',
  ];

  // Statistiques
  stats: CommissionStats = {
    total: 0,
    enCours: 0,
    terminees: 0,
    nonCommencees: 0,
    depassement: 0,
  };

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  private refreshSubscription!: Subscription;
  private timerSubscription!: Subscription;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private dialog: MatDialog,
    private exportService: ExportService,
  ) {}

  ngOnInit(): void {
    this.loadCommissionsToday();

    // Rafraîchissement automatique des données toutes les 30 secondes
    this.refreshSubscription = interval(30000).subscribe(() => {
      this.loadCommissionsToday();
    });

    // Compteur à rebours mis à jour chaque seconde
    this.timerSubscription = interval(1000).subscribe(() => {
      this.dataSource.data = [...this.dataSource.data];
      this.calculateStats();
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnDestroy(): void {
    if (this.refreshSubscription) this.refreshSubscription.unsubscribe();
    if (this.timerSubscription) this.timerSubscription.unsubscribe();
  }

  loadCommissionsToday(): void {
    this.service.getall('rh', 'commissions/today', true).subscribe({
      next: (res: any) => {
        this.dataSource.data = res.data || [];
        this.calculateStats();
      },
      error: (err) => {
        this.toastr.error('Erreur lors du chargement des commissions');
        console.error(err);
      },
    });
  }

  calculateStats(): void {
    const data = this.dataSource.data;
    this.stats.total = data.length;
    this.stats.nonCommencees = data.filter((c: any) => !c.heure_depart).length;
    this.stats.enCours = data.filter(
      (c: any) => c.heure_depart && !c.heure_retour,
    ).length;
    this.stats.terminees = data.filter((c: any) => c.heure_retour).length;
    this.stats.depassement = data.filter(
      (c: any) => this.getTempsRestant(c) === 'Dépassement',
    ).length;
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value
      .trim()
      .toLowerCase();
    this.dataSource.filter = filterValue;
  }

  openAddCommissionDialog(): void {
    this.service.getall('rh', 'employees').subscribe((res: any) => {
      const dialogRef = this.dialog.open(AddPermissionComponent, {
        width: 'auto',
        data: { employees: res.data },
      });

      dialogRef.afterClosed().subscribe((result) => {
        if (result) {
          this.service.create('rh', 'commissions', result).subscribe({
            next: () => {
              this.toastr.success('Commission ajoutée avec succès');
              this.loadCommissionsToday();
            },
            error: () =>
              this.toastr.error("Erreur lors de l'ajout de la commission"),
          });
        }
      });
    });
  }

  getTempsRestant(element: any): string {
    if (!element.heure_depart || !element.temps_prevu) return '-';
    if (element.heure_retour) return 'Terminé';

    const [hDepart, mDepart] = element.heure_depart.split(':').map(Number);
    const nowUTC = new Date();

    const departUTC = new Date(
      Date.UTC(
        nowUTC.getUTCFullYear(),
        nowUTC.getUTCMonth(),
        nowUTC.getUTCDate(),
        hDepart,
        mDepart,
        0,
      ),
    );

    const [hPrevu, mPrevu] = element.temps_prevu.split(':').map(Number);
    const dureePrevueMs = (hPrevu * 60 + mPrevu) * 60 * 1000;

    const finUTC = new Date(departUTC.getTime() + dureePrevueMs);
    const diffMs = finUTC.getTime() - nowUTC.getTime();

    if (diffMs <= 0) return 'Dépassement';

    const totalSec = Math.floor(diffMs / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;

    return `${h}h ${m}m ${s}s`;
  }

  getStatut(element: any): string {
    if (!element.heure_depart) return 'Non commencé';
    if (element.heure_retour) return 'Terminé';
    if (this.getTempsRestant(element) === 'Dépassement') return 'Dépassement';
    return 'En cours';
  }

  getStatutClass(element: any): string {
    if (!element.heure_depart) return 'badge-noncommence';
    if (element.heure_retour) return 'badge-termine';
    if (this.getTempsRestant(element) === 'Dépassement')
      return 'badge-depassement';
    return 'badge-encours';
  }

  confirmRetour(element: any): void {
    if (!element?.id) {
      this.toastr.error('Commission invalide');
      return;
    }
    this.service.getInURL('rh', 'commissions/retour', element.id).subscribe({
      next: (res: any) => {
        this.toastr.success(res.message);
        this.loadCommissionsToday();
      },
      error: () =>
        this.toastr.error('Erreur lors de la confirmation du retour'),
    });
  }

  sendMessage(element: any): void {
    if (!element?.id) {
      this.toastr.error('Commission invalide');
      return;
    }
    this.service.getInURL('rh', 'commissions/notify', element.id).subscribe({
      next: (res: any) => this.toastr.success(res.message),
      error: () => this.toastr.error("Erreur lors de l'envoi du message"),
    });
  }

  // Export Excel
  exportToExcel(): void {
    const data = this.dataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    this.exportService.exportToExcel({
      filename: 'commissions_du_jour',
      title: 'Commissions du Jour - ' + new Date().toLocaleDateString('fr-FR'),
      columns: [
        { header: 'Code', key: 'employee.code_employee', width: 15 },
        { header: 'Prénom', key: 'employee.prenom', width: 15 },
        { header: 'Nom', key: 'employee.nom', width: 15 },
        { header: 'Heure Départ', key: 'heure_depart', width: 15 },
        { header: 'Heure Retour', key: 'heure_retour', width: 15 },
        { header: 'Temps Prévu', key: 'temps_prevu', width: 15 },
        { header: 'Motif', key: 'motif', width: 30 },
      ],
      data: data,
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  // Imprimer avec PrintJS
  printList(): void {
    const data = this.dataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const rows = data
      .map(
        (c: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${c.employee?.code_employee || 'N/A'}</td>
        <td>${c.employee?.prenom || ''} ${c.employee?.nom || ''}</td>
        <td>${c.heure_depart || '-'}</td>
        <td>${c.heure_retour || '-'}</td>
        <td>${c.temps_prevu || '-'}</td>
        <td>${c.motif || '-'}</td>
        <td><span class="badge ${this.getStatutClass(c)}">${this.getStatut(c)}</span></td>
      </tr>
    `,
      )
      .join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>LISTE DES COMMISSIONS / PERMISSIONS</h2>
          <p>Date: ${today} | Total: ${data.length} commission(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total: <strong>${this.stats.total}</strong></span>
          <span class="stat">En cours: <strong>${this.stats.enCours}</strong></span>
          <span class="stat">Terminées: <strong>${this.stats.terminees}</strong></span>
          <span class="stat">Dépassements: <strong>${this.stats.depassement}</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Code</th>
              <th>Employé</th>
              <th>Départ</th>
              <th>Retour</th>
              <th>Temps Prévu</th>
              <th>Motif</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="print-footer">
          <p>Document généré le ${today} - SGRH</p>
        </div>
      </div>
    `;

    printJS({
      printable: htmlContent,
      type: 'raw-html',
      documentTitle: 'Commissions_' + today,
      style: this.getPrintStyles(),
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #9c27b0; padding-bottom: 10px; }
      .print-header h2 { color: #9c27b0; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; }
      .stat { font-size: 11px; }
      .stat strong { color: #9c27b0; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
      th { background-color: #9c27b0; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 9px; }
      .badge-noncommence { background: #ff9800; color: white; }
      .badge-encours { background: #2196f3; color: white; }
      .badge-termine { background: #4caf50; color: white; }
      .badge-depassement { background: #f44336; color: white; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }
}
