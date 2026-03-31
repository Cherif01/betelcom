import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { SanctionDialogComponent } from '../../../_dialogs/employer/sanction-dialog/sanction-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';
import { ToastrService } from 'ngx-toastr';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

interface SanctionStats {
  total: number;
  enCours: number;
  terminees: number;
  avertissements: number;
  suspensions: number;
  blames: number;
}

@Component({
  selector: 'app-sanctions',
  imports: [SHARED_IMPORTS],
  templateUrl: './sanctions.component.html',
  styleUrls: ['./sanctions.component.scss'],
})
export class SanctionsComponent implements OnInit, AfterViewInit {
  // DataSources
  sanctionsEnCoursDataSource = new MatTableDataSource<any>([]);
  historiqueDataSource = new MatTableDataSource<any>([]);

  // Colonnes
  displayedColumnsEnCours: string[] = ['employe', 'type', 'motif', 'dateDebut', 'jours', 'actions'];
  displayedColumnsHistorique: string[] = ['employe', 'type', 'motif', 'dateFin', 'statut'];

  // Statistiques
  stats: SanctionStats = {
    total: 0,
    enCours: 0,
    terminees: 0,
    avertissements: 0,
    suspensions: 0,
    blames: 0
  };

  @ViewChild('paginatorEnCours') paginatorEnCours!: MatPaginator;
  @ViewChild('paginatorHistorique') paginatorHistorique!: MatPaginator;
  @ViewChild('sortEnCours') sortEnCours!: MatSort;
  @ViewChild('sortHistorique') sortHistorique!: MatSort;

  constructor(
    private service: PublicServiceService,
    private dialog: MatDialog,
    private toastr: ToastrService,
    private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.loadSanctions();
  }

  ngAfterViewInit(): void {
    this.sanctionsEnCoursDataSource.paginator = this.paginatorEnCours;
    this.sanctionsEnCoursDataSource.sort = this.sortEnCours;
    this.historiqueDataSource.paginator = this.paginatorHistorique;
    this.historiqueDataSource.sort = this.sortHistorique;
  }

  /** Chargement des sanctions */
  loadSanctions(): void {
    this.service.getall('rh', 'sanctions').subscribe({
      next: (res: any) => {
        const sanctions = res.data || [];

        // Sanctions en cours = status == 1
        const enCours = sanctions.filter((s: any) => s.status_sanction == 1);
        this.sanctionsEnCoursDataSource.data = enCours;

        // Historique = status == 0
        const historiques = sanctions.filter((s: any) => s.status_sanction === 0);
        this.historiqueDataSource.data = historiques;

        // Calculer les statistiques
        this.calculateStats(sanctions);
      },
      error: (err) => {
        this.toastr.error('Erreur lors du chargement des sanctions');
        console.error('Erreur chargement sanctions', err);
      },
    });
  }

  /** Calculer les statistiques */
  calculateStats(sanctions: any[]): void {
    this.stats.total = sanctions.length;
    this.stats.enCours = sanctions.filter(s => s.status_sanction == 1).length;
    this.stats.terminees = sanctions.filter(s => s.status_sanction == 0).length;

    // Compter par type (adapter selon vos types)
    this.stats.avertissements = sanctions.filter(s =>
      s.typeSanction?.libelle?.toLowerCase().includes('avertissement')
    ).length;
    this.stats.suspensions = sanctions.filter(s =>
      s.typeSanction?.libelle?.toLowerCase().includes('suspension')
    ).length;
    this.stats.blames = sanctions.filter(s =>
      s.typeSanction?.libelle?.toLowerCase().includes('blâme') ||
      s.typeSanction?.libelle?.toLowerCase().includes('blame')
    ).length;
  }

  /** Recherche dans les sanctions en cours */
  applyFilterEnCours(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.sanctionsEnCoursDataSource.filter = filterValue.trim().toLowerCase();
  }

  /** Recherche dans l'historique */
  applyFilterHistorique(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.historiqueDataSource.filter = filterValue.trim().toLowerCase();
  }

  /** Terminer une sanction */
  terminerSanction(id: number): void {
    this.service.getInURL('rh', 'sanctions/status', id).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success(res.message);
          this.loadSanctions();
        }
      },
      error: (err) => {
        this.toastr.error('Erreur lors de la mise à jour');
        console.error(err);
      },
    });
  }

  /** Ouvrir le dialog d'ajout */
  openDialogSanction(): void {
    this.dialog
      .open(SanctionDialogComponent, {
        width: '600px',
      })
      .afterClosed()
      .subscribe((res) => {
        if (res) this.loadSanctions();
      });
  }

  /** Suppression */
  deleteFunction(id: number): void {
    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        data: {
          title: 'Suppression demandée !',
          message: 'Voulez-vous vraiment supprimer cette sanction ?',
          messageNo: 'Annuler',
          messageYes: 'Confirmer',
        },
      })
      .afterClosed()
      .subscribe((confirm: boolean) => {
        if (confirm) {
          this.service.delete('rh', 'sanctions', id).subscribe({
            next: (response: any) => {
              this.toastr.success(response.message, 'Succès');
              this.loadSanctions();
            },
            error: () => {
              this.toastr.error('Erreur lors de la suppression', 'Erreur');
            },
          });
        }
      });
  }

  /** Export Excel - Sanctions en cours */
  exportEnCoursToExcel(): void {
    const data = this.sanctionsEnCoursDataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    this.exportService.exportToExcel({
      filename: 'sanctions_en_cours',
      title: 'Sanctions en Cours',
      columns: [
        { header: 'Code Employé', key: 'employee.code_employee', width: 15 },
        { header: 'Employé', key: 'employee.prenom', width: 15 },
        { header: 'Nom', key: 'employee.nom', width: 15 },
        { header: 'Type', key: 'typeSanction.libelle', width: 20 },
        { header: 'Motif', key: 'motif', width: 30 },
        { header: 'Date Début', key: 'created_at', width: 15 },
        { header: 'Jours', key: 'jours', width: 10 }
      ],
      data: data
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  /** Export Excel - Historique */
  exportHistoriqueToExcel(): void {
    const data = this.historiqueDataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    this.exportService.exportToExcel({
      filename: 'historique_sanctions',
      title: 'Historique des Sanctions',
      columns: [
        { header: 'Code Employé', key: 'employee.code_employee', width: 15 },
        { header: 'Employé', key: 'employee.prenom', width: 15 },
        { header: 'Nom', key: 'employee.nom', width: 15 },
        { header: 'Type', key: 'typeSanction.libelle', width: 20 },
        { header: 'Motif', key: 'motif', width: 30 },
        { header: 'Date Fin', key: 'updated_at', width: 15 }
      ],
      data: data
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  /** Imprimer les sanctions en cours */
  printEnCours(): void {
    const data = this.sanctionsEnCoursDataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const rows = data.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.employee?.code_employee || 'N/A'}</td>
        <td>${item.employee?.prenom || ''} ${item.employee?.nom || ''}</td>
        <td>${item.typeSanction?.libelle || 'N/A'}</td>
        <td>${item.motif || 'N/A'}</td>
        <td>${item.created_at || 'N/A'}</td>
        <td><span class="badge badge-warning">${item.jours || 0} jours</span></td>
      </tr>
    `).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>SANCTIONS EN COURS</h2>
          <p>Date d'impression: ${today} | Total: ${data.length} sanction(s)</p>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Code</th>
              <th>Employé</th>
              <th>Type</th>
              <th>Motif</th>
              <th>Date Début</th>
              <th>Durée</th>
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
      documentTitle: 'Sanctions_En_Cours',
      style: this.getPrintStyles()
    });
  }

  /** Imprimer l'historique */
  printHistorique(): void {
    const data = this.historiqueDataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const rows = data.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.employee?.code_employee || 'N/A'}</td>
        <td>${item.employee?.prenom || ''} ${item.employee?.nom || ''}</td>
        <td>${item.typeSanction?.libelle || 'N/A'}</td>
        <td>${item.motif || 'N/A'}</td>
        <td>${item.updated_at || 'N/A'}</td>
        <td><span class="badge badge-success">Terminée</span></td>
      </tr>
    `).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>HISTORIQUE DES SANCTIONS</h2>
          <p>Date d'impression: ${today} | Total: ${data.length} sanction(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total: <strong>${this.stats.total}</strong></span>
          <span class="stat">En cours: <strong>${this.stats.enCours}</strong></span>
          <span class="stat">Terminées: <strong>${this.stats.terminees}</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Code</th>
              <th>Employé</th>
              <th>Type</th>
              <th>Motif</th>
              <th>Date Fin</th>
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
      documentTitle: 'Historique_Sanctions',
      style: this.getPrintStyles()
    });
  }

  /** Styles d'impression */
  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #dc3545; padding-bottom: 10px; }
      .print-header h2 { color: #dc3545; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; }
      .stat { font-size: 11px; }
      .stat strong { color: #dc3545; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px; }
      th { background-color: #dc3545; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 10px; }
      .badge-success { background: #28a745; color: white; }
      .badge-warning { background: #ffc107; color: #333; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }
}
