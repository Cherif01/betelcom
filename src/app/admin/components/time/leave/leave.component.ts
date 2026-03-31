import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { AddCongerComponent } from '../../../_dialogs/add-conger/add-conger.component';
import { PrintCongeFicheComponent } from '../../../_dialogs/print-conge-fiche/print-conge-fiche.component';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

export interface Conge {
  ref: string;
  photo: string;
  employe: string;
  type: string;
  dateDebut: string;
  dateFin: string;
  joursRestants: number;
  statut: string;
  statutColor: string;
}

interface CongeStats {
  total: number;
  enAttente: number;
  valides: number;
  termines: number;
  rejetes: number;
}

@Component({
  selector: 'app-leave',
  imports: [SHARED_IMPORTS],
  templateUrl: './leave.component.html',
  styleUrl: './leave.component.scss',
})
export class LeaveComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = [
    'ref',
    'employe',
    'type',
    'dateDebut',
    'dateFin',
    'echeance',
    'statut',
    'actions',
  ];
  dataSource = new MatTableDataSource<Conge>([]);

  // Statistiques
  stats: CongeStats = {
    total: 0,
    enAttente: 0,
    valides: 0,
    termines: 0,
    rejetes: 0,
  };

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private exportService: ExportService,
  ) {}

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  ngOnInit(): void {
    this.listeConges();
  }

  listeConges(): void {
    this.service.getall('rh', 'holidays').subscribe({
      next: (response) => {
        this.dataSource.data = response.data || [];
        this.calculateStats();
      },
      error: (error) => {
        this.toastr.error(error.error.message);
      },
    });
  }

  /**
   * Calculer les statistiques des congés
   */
  calculateStats(): void {
    const data = this.dataSource.data as any[];
    this.stats.total = data.length;
    this.stats.enAttente = data.filter(
      (c) => c.status_holiday === 'en attente',
    ).length;
    this.stats.valides = data.filter(
      (c) => c.status_holiday === 'valider',
    ).length;
    this.stats.termines = data.filter(
      (c) => c.status_holiday === 'terminer',
    ).length;
    this.stats.rejetes = data.filter(
      (c) => c.status_holiday === 'rejeté' || c.status_holiday === 'rejeter',
    ).length;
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

    this.exportService.exportToExcel({
      filename: 'liste_conges',
      title: 'Liste des Congés',
      columns: [
        { header: 'Réf', key: 'id', width: 10 },
        { header: 'Employé', key: 'employee.prenom', width: 15 },
        { header: 'Nom', key: 'employee.nom', width: 15 },
        { header: 'Type de Congé', key: 'type_holiday', width: 20 },
        { header: 'Date Début', key: 'date_debut', width: 15 },
        { header: 'Date Fin', key: 'date_fin', width: 15 },
        { header: 'Jours', key: 'jours', width: 10 },
        { header: 'Statut', key: 'status_holiday', width: 15 },
        { header: 'Commentaire', key: 'commentaire', width: 30 },
      ],
      data: data,
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  /**
   * Imprimer la liste via PrintJS
   */
  printList(): void {
    const data = this.dataSource.filteredData as any[];
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const rows = data
      .map(
        (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${item.employee?.prenom || ''} ${item.employee?.nom || ''}</td>
        <td>${item.type_holiday || 'N/A'}</td>
        <td>${item.date_debut}</td>
        <td>${item.date_fin}</td>
        <td>${item.jours || 0}</td>
        <td><span class="badge badge-${item.status_holiday === 'valider' ? 'success' : item.status_holiday === 'en attente' ? 'warning' : item.status_holiday === 'rejeter' ? 'danger' : 'secondary'}">${item.status_holiday}</span></td>
      </tr>
    `,
      )
      .join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>LISTE DES CONGÉS</h2>
          <p>Date d'impression: ${today} | Total: ${data.length} demande(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total: <strong>${this.stats.total}</strong></span>
          <span class="stat">En attente: <strong>${this.stats.enAttente}</strong></span>
          <span class="stat">Validés: <strong>${this.stats.valides}</strong></span>
          <span class="stat">Terminés: <strong>${this.stats.termines}</strong></span>
          <span class="stat">Rejetés: <strong>${this.stats.rejetes}</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Employé</th>
              <th>Type</th>
              <th>Date Début</th>
              <th>Date Fin</th>
              <th>Jours</th>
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
      documentTitle: 'Liste_Conges',
      style: this.getPrintStyles(),
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #035397; padding-bottom: 10px; }
      .print-header h2 { color: #035397; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; }
      .stat { font-size: 11px; }
      .stat strong { color: #035397; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 11px; }
      th { background-color: #035397; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 10px; }
      .badge-success { background: #28a745; color: white; }
      .badge-warning { background: #ffc107; color: #333; }
      .badge-danger { background: #dc3545; color: white; }
      .badge-secondary { background: #6c757d; color: white; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }

  // Vérifie l’échéance par rapport à la date de fin
  getEcheance(dateFin: string): string {
    const now = new Date();
    const fin = new Date(dateFin.split('/').reverse().join('-')); // dd/mm/yyyy → yyyy-mm-dd
    const diff = Math.floor(
      (fin.getTime() - now.getTime()) / (1000 * 3600 * 24),
    );

    if (diff < 0) return 'Expiré';
    if (diff === 0) return 'Dernier jour';
    if (diff <= 5) return `⚠ Échéance dans ${diff} j`;
    return `${diff} j restants`;
  }

  addLeave() {
    this.dialog
      .open(AddCongerComponent, {
        width: '900px',
        maxWidth: '95vw',
        panelClass: 'conge-dialog-container',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          // Le congé a été créé dans le dialog, on rafraîchit la liste
          this.listeConges();
        }
      });
  }

  validerConge(conger_id: any) {
    // Exemple d’appel API ou logique locale
    const payload = {
      status: 'valider',
    };
    this.service
      .updateByURL('rh', 'holidays/status', conger_id, payload)
      .subscribe({
        next: (res: any) => {
          if (res.status === 1) this.toastr.success(res.message);
          this.listeConges();
        },
        error: (err) => {
          console.log(err);
        },
      });
  }

  terminerConge(conger_id: any) {
    // Exemple d’appel API ou logique locale
    const payload = {
      status: 'terminer',
    };
    this.service
      .updateByURL('rh', 'holidays/status', conger_id, payload)
      .subscribe({
        next: (res: any) => {
          if (res.status === 1) this.toastr.success(res.message);
          this.listeConges();
        },
        error: (err) => {
          console.log(err);
        },
      });
  }

  rejeterConge(conger_id: any) {
    // Exemple d'appel API ou logique locale
    const payload = {
      status: 'rejeter',
    };
    this.service
      .updateByURL('rh', 'holidays/status', conger_id, payload)
      .subscribe({
        next: (res: any) => {
          if (res.status === 1) this.toastr.success(res.message);
          this.listeConges();
        },
        error: (err) => {
          console.log(err);
        },
      });
  }

  /**
   * Ouvrir le dialog d'impression de la fiche d'autorisation
   */
  openPrintDialog(conge: any): void {
    this.dialog.open(PrintCongeFicheComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'print-conge-dialog',
      data: { conge: conge },
    });
  }

  /**
   * Gestion erreur image - affiche l'avatar placeholder
   */
  onImageError(event: Event, employee: any): void {
    if (employee) {
      employee.photoError = true;
    }
  }

  /**
   * Générer les initiales à partir du prénom et nom
   */
  getInitials(prenom: string, nom: string): string {
    const p = prenom?.charAt(0)?.toUpperCase() || '';
    const n = nom?.charAt(0)?.toUpperCase() || '';
    return p + n || 'U';
  }

  /**
   * Générer une couleur basée sur le nom pour l'avatar
   */
  getAvatarColor(name: string): string {
    const colors = [
      '#2563EB', // Bleu
      '#7C3AED', // Violet
      '#059669', // Vert
      '#DC2626', // Rouge
      '#D97706', // Orange
      '#0891B2', // Cyan
      '#4F46E5', // Indigo
      '#DB2777', // Rose
      '#065F46', // Vert foncé
      '#7C2D12', // Marron
    ];
    if (!name) return colors[0];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }
}
