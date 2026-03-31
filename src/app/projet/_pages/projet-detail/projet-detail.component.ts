import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { ProjetService } from '../../_service/projet.service';
import {
  Projet,
  Etape,
  SousEtape,
  Tache,
  TYPE_PROJET_LABELS,
  STATUT_PROJET_LABELS,
  STATUT_TACHE_LABELS,
  STATUT_PROJET_COLORS,
  STATUT_TACHE_COLORS,
  PRIORITE_TACHE_LABELS,
  PRIORITE_TACHE_COLORS,
  StatutTache,
} from '../../_models/projet.model';
import { ProjetFormDialogComponent } from '../../_dialogs/projet-form-dialog/projet-form-dialog.component';
import { EtapeFormDialogComponent } from '../../_dialogs/etape-form-dialog/etape-form-dialog.component';
import { TacheFormDialogComponent } from '../../_dialogs/tache-form-dialog/tache-form-dialog.component';
import { ConfirmDialogComponent } from '../../_dialogs/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-projet-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MatTabsModule,
  ],
  templateUrl: './projet-detail.component.html',
  styleUrl: './projet-detail.component.scss',
})
export class ProjetDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private toastr = inject(ToastrService);
  private projetService = inject(ProjetService);

  projet: Projet | null = null;
  taches: Tache[] = [];
  loading = true;
  activeTab = 0;

  // Labels
  typeLabels = TYPE_PROJET_LABELS;
  statutProjetLabels = STATUT_PROJET_LABELS;
  statutTacheLabels = STATUT_TACHE_LABELS;
  statutProjetColors = STATUT_PROJET_COLORS;
  statutTacheColors = STATUT_TACHE_COLORS;
  prioriteLabels = PRIORITE_TACHE_LABELS;
  prioriteColors = PRIORITE_TACHE_COLORS;

  // Current user (mock)
  currentUser = { id: 1, name: 'Utilisateur Connecté' };

  ngOnInit(): void {
    const id = this.route.snapshot.params['id'];
    if (id) {
      this.loadProjet(+id);
    } else {
      this.router.navigate(['/projet/liste']);
    }
  }

  loadProjet(id: number): void {
    this.loading = true;
    this.projetService.getProjetById(id).subscribe({
      next: (projet) => {
        if (projet) {
          this.projet = projet;
          this.loadTaches(id);
        } else {
          this.toastr.error('Projet non trouvé');
          this.router.navigate(['/projet/liste']);
        }
        this.loading = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement');
        this.loading = false;
      },
    });
  }

  loadTaches(projetId: number): void {
    this.projetService.getTachesByProjet(projetId).subscribe({
      next: (taches) => {
        this.taches = taches;
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/projet/liste']);
  }

  editProjet(): void {
    if (!this.projet) return;

    const dialogRef = this.dialog.open(ProjetFormDialogComponent, {
      width: '600px',
      maxHeight: '90vh',
      data: { projet: this.projet },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.projet) {
        this.projetService.updateProjet(this.projet.id, result).subscribe({
          next: () => {
            this.toastr.success('Projet mis à jour');
            this.loadProjet(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur lors de la mise à jour'),
        });
      }
    });
  }

  // ==================== ÉTAPES ====================

  addEtape(): void {
    if (!this.projet) return;

    const dialogRef = this.dialog.open(EtapeFormDialogComponent, {
      width: '500px',
      data: { projetId: this.projet.id },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.projet) {
        this.projetService.addEtape(this.projet.id, result).subscribe({
          next: () => {
            this.toastr.success('Étape ajoutée');
            this.loadProjet(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur lors de l\'ajout'),
        });
      }
    });
  }

  editEtape(etape: Etape): void {
    if (!this.projet) return;

    const dialogRef = this.dialog.open(EtapeFormDialogComponent, {
      width: '500px',
      data: { projetId: this.projet.id, etape },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.projet) {
        this.projetService.updateEtape(this.projet.id, etape.id, result).subscribe({
          next: () => {
            this.toastr.success('Étape mise à jour');
            this.loadProjet(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur lors de la mise à jour'),
        });
      }
    });
  }

  deleteEtape(etape: Etape): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Supprimer l\'étape',
        message: `Êtes-vous sûr de vouloir supprimer "${etape.libelle}" et toutes ses sous-étapes ?`,
        confirmText: 'Supprimer',
        type: 'danger',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed && this.projet) {
        this.projetService.deleteEtape(this.projet.id, etape.id).subscribe({
          next: () => {
            this.toastr.success('Étape supprimée');
            this.loadProjet(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur lors de la suppression'),
        });
      }
    });
  }

  // ==================== SOUS-ÉTAPES ====================

  addSousEtape(etape: Etape): void {
    if (!this.projet) return;

    const dialogRef = this.dialog.open(EtapeFormDialogComponent, {
      width: '500px',
      data: { projetId: this.projet.id, etapeId: etape.id, isSousEtape: true },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.projet) {
        this.projetService.addSousEtape(this.projet.id, etape.id, result).subscribe({
          next: () => {
            this.toastr.success('Sous-étape ajoutée');
            this.loadProjet(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur lors de l\'ajout'),
        });
      }
    });
  }

  completeSousEtape(etape: Etape, sousEtape: SousEtape): void {
    if (!this.projet || sousEtape.statut === 'termine') return;

    this.projetService.completeSousEtape(
      this.projet.id,
      etape.id,
      sousEtape.id,
      this.currentUser
    ).subscribe({
      next: () => {
        this.toastr.success('Sous-étape complétée !');
        this.loadProjet(this.projet!.id);
      },
      error: () => this.toastr.error('Erreur'),
    });
  }

  // ==================== TÂCHES (Mode libre) ====================

  addTache(parentId?: number): void {
    if (!this.projet) return;

    const dialogRef = this.dialog.open(TacheFormDialogComponent, {
      width: '500px',
      data: { projetId: this.projet.id, parentId },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result && this.projet) {
        this.projetService.addTache({ ...result, projetId: this.projet.id, parentId }).subscribe({
          next: () => {
            this.toastr.success(parentId ? 'Sous-tâche ajoutée' : 'Tâche ajoutée');
            this.loadTaches(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur lors de l\'ajout'),
        });
      }
    });
  }

  updateTacheStatut(tache: Tache, statut: StatutTache): void {
    this.projetService.updateTache(tache.id, { statut }).subscribe({
      next: () => {
        this.toastr.success('Statut mis à jour');
        this.loadTaches(this.projet!.id);
      },
      error: () => this.toastr.error('Erreur'),
    });
  }

  completeTache(tache: Tache): void {
    this.projetService.completeTache(tache.id, this.currentUser).subscribe({
      next: () => {
        this.toastr.success('Tâche terminée !');
        this.loadTaches(this.projet!.id);
      },
      error: () => this.toastr.error('Erreur'),
    });
  }

  deleteTache(tache: Tache): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Supprimer la tâche',
        message: `Supprimer "${tache.libelle}" ?`,
        confirmText: 'Supprimer',
        type: 'danger',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.projetService.deleteTache(tache.id).subscribe({
          next: () => {
            this.toastr.success('Tâche supprimée');
            this.loadTaches(this.projet!.id);
          },
          error: () => this.toastr.error('Erreur'),
        });
      }
    });
  }

  // ==================== HELPERS ====================

  getCompletedEtapes(): number {
    if (!this.projet?.etapes) return 0;
    return this.projet.etapes.filter(e => e.statut === 'termine').length;
  }

  getCompletedTaches(): number {
    return this.taches.filter(t => t.statut === 'termine').length;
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

  formatDateTime(date: Date | string): string {
    return new Date(date).toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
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

  getStatutClass(statut: string): string {
    const classMap: Record<string, string> = {
      brouillon: 'neutral',
      planifie: 'info',
      en_cours: 'primary',
      en_pause: 'warning',
      termine: 'success',
      annule: 'danger',
      a_faire: 'neutral',
      en_revue: 'warning',
      bloque: 'danger',
    };
    return classMap[statut] || 'neutral';
  }
}
