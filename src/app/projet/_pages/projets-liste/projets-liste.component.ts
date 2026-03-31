import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { ToastrService } from 'ngx-toastr';
import { ProjetService } from '../../_service/projet.service';
import {
  Projet,
  TypeProjet,
  StatutProjet,
  TYPE_PROJET_LABELS,
  STATUT_PROJET_LABELS,
  STATUT_PROJET_COLORS,
} from '../../_models/projet.model';
import { ProjetFormDialogComponent } from '../../_dialogs/projet-form-dialog/projet-form-dialog.component';
import { ConfirmDialogComponent } from '../../_dialogs/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-projets-liste',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MatDividerModule,
  ],
  templateUrl: './projets-liste.component.html',
  styleUrl: './projets-liste.component.scss',
})
export class ProjetsListeComponent implements OnInit {
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private toastr = inject(ToastrService);
  private projetService = inject(ProjetService);

  projets: Projet[] = [];
  filteredProjets: Projet[] = [];
  loading = true;

  // Filtres
  searchTerm = '';
  filterStatut: StatutProjet | '' = '';
  filterType: TypeProjet | '' = '';
  viewMode: 'grid' | 'list' = 'grid';

  // Labels
  typeLabels = TYPE_PROJET_LABELS;
  statutLabels = STATUT_PROJET_LABELS;
  statutColors = STATUT_PROJET_COLORS;

  ngOnInit(): void {
    this.loadProjets();
  }

  loadProjets(): void {
    this.loading = true;
    this.projetService.getProjets().subscribe({
      next: (projets) => {
        this.projets = projets;
        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des projets');
        this.loading = false;
      },
    });
  }

  applyFilters(): void {
    let result = [...this.projets];

    // Filtre par recherche
    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      result = result.filter(
        (p) =>
          p.libelle.toLowerCase().includes(term) ||
          p.reference.toLowerCase().includes(term) ||
          p.description?.toLowerCase().includes(term)
      );
    }

    // Filtre par statut
    if (this.filterStatut) {
      result = result.filter((p) => p.statut === this.filterStatut);
    }

    // Filtre par type
    if (this.filterType) {
      result = result.filter((p) => p.type === this.filterType);
    }

    this.filteredProjets = result;
  }

  openProjetDialog(projet?: Projet): void {
    const dialogRef = this.dialog.open(ProjetFormDialogComponent, {
      width: '600px',
      maxHeight: '90vh',
      data: { projet },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        if (projet) {
          // Mise à jour
          this.projetService.updateProjet(projet.id, result).subscribe({
            next: () => {
              this.toastr.success('Projet mis à jour avec succès');
              this.loadProjets();
            },
            error: () => this.toastr.error('Erreur lors de la mise à jour'),
          });
        } else {
          // Création
          this.projetService.createProjet(result).subscribe({
            next: (newProjet) => {
              this.toastr.success('Projet créé avec succès');
              this.loadProjets();
              // Optionnel: naviguer vers le détail
              // this.router.navigate(['/projet/detail', newProjet.id]);
            },
            error: () => this.toastr.error('Erreur lors de la création'),
          });
        }
      }
    });
  }

  viewProjet(projet: Projet): void {
    this.router.navigate(['/projet/detail', projet.id]);
  }

  confirmDelete(projet: Projet): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Supprimer le projet',
        message: `Êtes-vous sûr de vouloir supprimer le projet "${projet.libelle}" ?`,
        confirmText: 'Supprimer',
        cancelText: 'Annuler',
        type: 'danger',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.projetService.deleteProjet(projet.id).subscribe({
          next: () => {
            this.toastr.success('Projet supprimé');
            this.loadProjets();
          },
          error: () => this.toastr.error('Erreur lors de la suppression'),
        });
      }
    });
  }

  updateStatut(projet: Projet, statut: StatutProjet): void {
    this.projetService.updateProjetStatut(projet.id, statut).subscribe({
      next: () => {
        this.toastr.success(`Statut mis à jour: ${this.statutLabels[statut]}`);
        this.loadProjets();
      },
      error: () => this.toastr.error('Erreur lors de la mise à jour du statut'),
    });
  }

  getStatutClass(statut: StatutProjet): string {
    const classMap: Record<StatutProjet, string> = {
      brouillon: 'neutral',
      planifie: 'info',
      en_cours: 'success',
      en_pause: 'warning',
      termine: 'primary',
      annule: 'danger',
    };
    return classMap[statut] || 'neutral';
  }

  getProgressColor(progression: number): string {
    if (progression >= 100) return '#10B981';
    if (progression >= 75) return '#3B82F6';
    if (progression >= 50) return '#F59E0B';
    if (progression >= 25) return '#F97316';
    return '#EF4444';
  }

  formatDate(date: Date | string): string {
    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  formatMontant(montant?: number): string {
    if (!montant) return '-';
    return new Intl.NumberFormat('fr-GN', {
      style: 'currency',
      currency: 'GNF',
      maximumFractionDigits: 0,
    }).format(montant);
  }

  getDaysRemaining(dateFin: Date | string): { value: number; label: string; class: string } {
    const now = new Date();
    const end = new Date(dateFin);
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (diff < 0) {
      return { value: Math.abs(diff), label: 'jours de retard', class: 'danger' };
    } else if (diff === 0) {
      return { value: 0, label: 'Échéance aujourd\'hui', class: 'warning' };
    } else if (diff <= 7) {
      return { value: diff, label: 'jours restants', class: 'warning' };
    } else {
      return { value: diff, label: 'jours restants', class: 'success' };
    }
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.filterStatut = '';
    this.filterType = '';
    this.applyFilters();
  }

  get typesOptions(): { value: TypeProjet; label: string }[] {
    return Object.entries(this.typeLabels).map(([value, label]) => ({
      value: value as TypeProjet,
      label,
    }));
  }

  get statutsOptions(): { value: StatutProjet; label: string }[] {
    return Object.entries(this.statutLabels).map(([value, label]) => ({
      value: value as StatutProjet,
      label,
    }));
  }
}
