import { Component, ViewChild, OnInit, AfterViewInit } from '@angular/core';
import { TrainingsComponent } from '../../../_dialogs/trainings/trainings.component';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { TrainingsDetailsComponent } from '../../../_dialogs/trainings-details/trainings-details.component';
import { CategoryFormationComponent } from '../../../_dialogs/category-formation/category-formation.component';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

interface FormationStats {
  total: number;
  enCours: number;
  terminees: number;
  aVenir: number;
  totalParticipants: number;
}

interface CategoryFormation {
  id: number;
  name: string;
  description: string | null;
  status: number;
}

@Component({
  selector: 'app-gestion-formation',
  imports: [SHARED_IMPORTS],
  templateUrl: './gestion-formation.component.html',
  styleUrl: './gestion-formation.component.scss',
})
export class GestionFormationComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = [
    'code_formation',
    'libelle',
    'description',
    'date_debut',
    'date_fin',
    'participants',
    'statut',
    'actions',
  ];

  dataSource = new MatTableDataSource<any>([]);
  loading = false;
  loadingCategories = false;

  // Catégories
  categories: CategoryFormation[] = [];
  allFormations: any[] = [];
  selectedCategoryIndex = 0;

  stats: FormationStats = {
    total: 0,
    enCours: 0,
    terminees: 0,
    aVenir: 0,
    totalParticipants: 0
  };

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private service: PublicServiceService,
    private dialog: MatDialog,
    private toastr: ToastrService,
    private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.loadCategories();
    this.loadFormations();
  }

  loadCategories(): void {
    this.loadingCategories = true;
    this.service.getall('settings', 'category-formations').subscribe({
      next: (res) => {
        this.categories = Array.isArray(res) ? res : res?.data ?? [];
        // Filtrer uniquement les catégories actives
        this.categories = this.categories.filter(c => c.status === 1);
        this.loadingCategories = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des catégories');
        this.loadingCategories = false;
      },
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  loadFormations() {
    this.loading = true;
    this.service.getall('gestion', 'formations').subscribe({
      next: (res: any) => {
        const data = Array.isArray(res) ? res : res?.data ?? [];
        this.allFormations = data;
        this.filterFormationsByCategory();
        this.calculateStats();
        this.loading = false;
      },
      error: (err) => {
        this.toastr.warning(err.statusText, 'Erreur!');
        this.loading = false;
      },
    });
  }

  // Filtrer les formations par catégorie sélectionnée
  filterFormationsByCategory(): void {
    if (this.selectedCategoryIndex === 0) {
      // Tab "Toutes" - afficher toutes les formations
      this.dataSource.data = this.allFormations;
    } else {
      const category = this.categories[this.selectedCategoryIndex - 1];
      if (category) {
        this.dataSource.data = this.allFormations.filter(
          (f: any) => f.category?.id === category.id
        );
      }
    }
  }

  // Changement de tab
  onTabChange(index: number): void {
    this.selectedCategoryIndex = index;
    this.filterFormationsByCategory();
  }

  // Obtenir le nombre de formations par catégorie
  getFormationCountByCategory(categoryId: number): number {
    return this.allFormations.filter((f: any) => f.category?.id === categoryId).length;
  }

  // Formations sans catégorie
  getUncategorizedCount(): number {
    return this.allFormations.filter((f: any) => !f.category).length;
  }

  calculateStats(): void {
    const data = this.allFormations;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    this.stats.total = data.length;
    this.stats.totalParticipants = data.reduce((sum: number, f: any) => sum + (f.participants?.length || 0), 0);

    // En cours (status encours et date_fin non dépassée)
    this.stats.enCours = data.filter((f: any) => {
      if (f.status !== 'encours') return false;
      const fin = f.date_fin ? new Date(f.date_fin) : null;
      return !fin || fin >= today;
    }).length;

    // Terminées
    this.stats.terminees = data.filter((f: any) => f.status === 'terminer').length;

    // En attente
    this.stats.aVenir = data.filter((f: any) => f.status === 'en attente').length;
  }

  getStatut(formation: any): string {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const fin = formation.date_fin ? new Date(formation.date_fin) : null;

    // Si statut est "encours" mais date de fin dépassée → Dépassé
    if (formation.status === 'encours' && fin && fin < today) {
      return 'Dépassé';
    }

    // Sinon, utiliser le statut de la formation
    switch (formation.status) {
      case 'en attente': return 'En attente';
      case 'encours': return 'En cours';
      case 'terminer': return 'Terminée';
      case 'annuler': return 'Annulée';
      default: return 'En attente';
    }
  }

  getStatutClass(formation: any): string {
    const statut = this.getStatut(formation);
    switch (statut) {
      case 'En attente': return 'badge-avenir';
      case 'En cours': return 'badge-encours';
      case 'Terminée': return 'badge-terminee';
      case 'Annulée': return 'badge-annulee';
      case 'Dépassé': return 'badge-depasse';
      default: return '';
    }
  }

  applyFilter(event: Event) {
    const value = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.dataSource.filter = value;
  }

  openDialogAdd(formation: any = null) {
    this.dialog
      .open(TrainingsComponent, {
        width: '600px',
        data: formation,
      })
      .afterClosed()
      .subscribe((res) => {
        if (res) this.loadFormations();
      });
  }

  openDialogDetails(formation: any = null) {
    this.dialog
      .open(TrainingsDetailsComponent, {
        width: '700px',
        data: formation,
      })
      .afterClosed()
      .subscribe((res) => {
        if (res) this.loadFormations();
      });
  }

  openCategoriesDialog(): void {
    this.dialog.open(CategoryFormationComponent, {
      width: '600px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'modern-dialog',
    }).afterClosed().subscribe(() => {
      this.loadCategories();
    });
  }

  deleteFormation(id: number) {
    if (confirm('Voulez-vous supprimer cette formation ?')) {
      this.service.delete('gestion', 'formations', id).subscribe({
        next: () => {
          this.toastr.success('Formation supprimée avec succès');
          this.loadFormations();
        },
        error: (err) => {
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

    const exportData = data.map((f: any) => ({
      code_formation: f.code_formation,
      libelle: f.libelle,
      description: f.description,
      date_debut: f.date_debut,
      date_fin: f.date_fin,
      participants: f.participants?.length || 0,
      statut: this.getStatut(f)
    }));

    this.exportService.exportToExcel({
      filename: 'liste_formations',
      title: 'Liste des Formations',
      columns: [
        { header: 'Code', key: 'code_formation', width: 15 },
        { header: 'Libellé', key: 'libelle', width: 25 },
        { header: 'Description', key: 'description', width: 30 },
        { header: 'Date Début', key: 'date_debut', width: 15 },
        { header: 'Date Fin', key: 'date_fin', width: 15 },
        { header: 'Participants', key: 'participants', width: 12 },
        { header: 'Statut', key: 'statut', width: 12 }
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
    const rows = data.map((f: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${f.code_formation || ''}</td>
        <td>${f.libelle || ''}</td>
        <td>${f.description?.substring(0, 30) || ''}${f.description?.length > 30 ? '...' : ''}</td>
        <td>${f.date_debut || '-'}</td>
        <td>${f.date_fin || '-'}</td>
        <td class="text-center">${f.participants?.length || 0}</td>
        <td><span class="badge ${this.getStatutClass(f)}">${this.getStatut(f)}</span></td>
      </tr>
    `).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>LISTE DES FORMATIONS</h2>
          <p>Date d'impression: ${today} | Total: ${data.length} formation(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total: <strong>${this.stats.total}</strong></span>
          <span class="stat">En Cours: <strong>${this.stats.enCours}</strong></span>
          <span class="stat">Terminées: <strong>${this.stats.terminees}</strong></span>
          <span class="stat">À Venir: <strong>${this.stats.aVenir}</strong></span>
          <span class="stat">Participants: <strong>${this.stats.totalParticipants}</strong></span>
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
              <th>Participants</th>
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
      documentTitle: 'Liste_Formations',
      style: this.getPrintStyles()
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #673ab7; padding-bottom: 10px; }
      .print-header h2 { color: #673ab7; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; flex-wrap: wrap; }
      .stat { font-size: 11px; }
      .stat strong { color: #673ab7; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
      th { background-color: #673ab7; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .text-center { text-align: center; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 9px; }
      .badge-encours { background: #2196f3; color: white; }
      .badge-terminee { background: #4caf50; color: white; }
      .badge-avenir { background: #ff9800; color: white; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }
}
