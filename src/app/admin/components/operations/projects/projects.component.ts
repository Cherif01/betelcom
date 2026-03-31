import { Component, ViewChild, OnInit, AfterViewInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AddProjectComponent } from '../../../_dialogs/add-project/add-project.component';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

interface ProjectStats {
  total: number;
  enAttente: number;
  enCours: number;
  termines: number;
  annules: number;
}

@Component({
  selector: 'app-projects',
  imports: [SHARED_IMPORTS],
  templateUrl: './projects.component.html',
  styleUrl: './projects.component.scss',
})
export class ProjectsComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = [
    'ref',
    'libelle',
    'description',
    'dateDebut',
    'dateFin',
    'statut',
    'echeance',
    'actions',
  ];
  dataSource = new MatTableDataSource<any>([]);
  loading = false;

  stats: ProjectStats = {
    total: 0,
    enAttente: 0,
    enCours: 0,
    termines: 0,
    annules: 0
  };

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.listeProjects();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  listeProjects(): void {
    this.loading = true;
    this.service.getall('gestion', 'projects').subscribe({
      next: (response) => {
        const data = Array.isArray(response) ? response : response?.data ?? [];
        this.dataSource.data = data;
        this.calculateStats();
        this.loading = false;
      },
      error: (error) => {
        this.toastr.error(error.error?.message || 'Erreur lors du chargement');
        this.loading = false;
      },
    });
  }

  calculateStats(): void {
    const data = this.dataSource.data;
    this.stats.total = data.length;
    this.stats.enAttente = data.filter((p: any) => p.status_project === 'en attente').length;
    this.stats.enCours = data.filter((p: any) => p.status_project === 'encours').length;
    this.stats.termines = data.filter((p: any) => p.status_project === 'terminer').length;
    this.stats.annules = data.filter((p: any) => p.status_project === 'annuler').length;
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  getEcheance(dateFin: string): string {
    if (!dateFin) return 'Non défini';
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const fin = new Date(dateFin);
    const diff = Math.floor((fin.getTime() - now.getTime()) / (1000 * 3600 * 24));

    if (diff < 0) return 'Expiré';
    if (diff === 0) return "Aujourd'hui";
    if (diff <= 5) return `${diff} j`;
    return `${diff} j`;
  }

  getEcheanceClass(dateFin: string): string {
    if (!dateFin) return 'echeance-none';
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const fin = new Date(dateFin);
    const diff = Math.floor((fin.getTime() - now.getTime()) / (1000 * 3600 * 24));

    if (diff < 0) return 'echeance-expire';
    if (diff <= 5) return 'echeance-warning';
    return 'echeance-ok';
  }

  getStatutLabel(status: string): string {
    switch (status) {
      case 'en attente': return 'En Attente';
      case 'encours': return 'En Cours';
      case 'terminer': return 'Terminé';
      case 'annuler': return 'Annulé';
      default: return status || 'N/A';
    }
  }

  getStatutClass(status: string): string {
    switch (status) {
      case 'en attente': return 'badge-attente';
      case 'encours': return 'badge-encours';
      case 'terminer': return 'badge-termine';
      case 'annuler': return 'badge-annule';
      default: return '';
    }
  }

  addProject(): void {
    this.dialog
      .open(AddProjectComponent, {
        width: '600px',
      })
      .afterClosed()
      .subscribe((res) => {
        if (res) this.listeProjects();
      });
  }

  editProject(project: any): void {
    this.dialog
      .open(AddProjectComponent, {
        width: '600px',
        data: project,
      })
      .afterClosed()
      .subscribe((res) => {
        if (res) this.listeProjects();
      });
  }

  deleteProject(id: number): void {
    if (confirm('Voulez-vous supprimer ce projet ?')) {
      this.service.delete('gestion', 'projects', id).subscribe({
        next: () => {
          this.toastr.success('Projet supprimé avec succès');
          this.listeProjects();
        },
        error: () => {
          this.toastr.error('Erreur lors de la suppression');
        },
      });
    }
  }

  exportToExcel(): void {
    const data = this.dataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    const exportData = data.map((p: any) => ({
      code_project: p.code_project,
      libelle: p.libelle,
      description: p.description,
      date_debut: p.date_debut,
      date_fin: p.date_fin,
      statut: this.getStatutLabel(p.status_project),
      echeance: this.getEcheance(p.date_fin)
    }));

    this.exportService.exportToExcel({
      filename: 'liste_projets',
      title: 'Liste des Projets',
      columns: [
        { header: 'Code', key: 'code_project', width: 15 },
        { header: 'Libellé', key: 'libelle', width: 25 },
        { header: 'Description', key: 'description', width: 30 },
        { header: 'Date Début', key: 'date_debut', width: 15 },
        { header: 'Date Fin', key: 'date_fin', width: 15 },
        { header: 'Statut', key: 'statut', width: 12 },
        { header: 'Échéance', key: 'echeance', width: 12 }
      ],
      data: exportData
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  printList(): void {
    const data = this.dataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const rows = data.map((p: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${p.code_project || 'N/A'}</td>
        <td>${p.libelle || ''}</td>
        <td>${p.description?.substring(0, 25) || ''}${p.description?.length > 25 ? '...' : ''}</td>
        <td>${p.date_debut || '-'}</td>
        <td>${p.date_fin || '-'}</td>
        <td><span class="badge ${this.getStatutClass(p.status_project)}">${this.getStatutLabel(p.status_project)}</span></td>
        <td><span class="echeance ${this.getEcheanceClass(p.date_fin)}">${this.getEcheance(p.date_fin)}</span></td>
      </tr>
    `).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>LISTE DES PROJETS</h2>
          <p>Date d'impression: ${today} | Total: ${data.length} projet(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total: <strong>${this.stats.total}</strong></span>
          <span class="stat">En Attente: <strong>${this.stats.enAttente}</strong></span>
          <span class="stat">En Cours: <strong>${this.stats.enCours}</strong></span>
          <span class="stat">Terminés: <strong>${this.stats.termines}</strong></span>
          <span class="stat">Annulés: <strong>${this.stats.annules}</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Code</th>
              <th>Libellé</th>
              <th>Description</th>
              <th>Début</th>
              <th>Fin</th>
              <th>Statut</th>
              <th>Échéance</th>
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
      documentTitle: 'Liste_Projets',
      style: this.getPrintStyles()
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #009688; padding-bottom: 10px; }
      .print-header h2 { color: #009688; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; flex-wrap: wrap; }
      .stat { font-size: 11px; }
      .stat strong { color: #009688; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
      th { background-color: #009688; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 9px; }
      .badge-attente { background: #ff9800; color: white; }
      .badge-encours { background: #2196f3; color: white; }
      .badge-termine { background: #4caf50; color: white; }
      .badge-annule { background: #f44336; color: white; }
      .echeance { padding: 2px 6px; border-radius: 4px; font-size: 9px; }
      .echeance-ok { background: #e8f5e9; color: #2e7d32; }
      .echeance-warning { background: #fff3e0; color: #e65100; }
      .echeance-expire { background: #ffebee; color: #c62828; }
      .echeance-none { background: #f5f5f5; color: #666; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }
}
