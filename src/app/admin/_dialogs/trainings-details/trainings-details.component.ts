import { Component, Inject, OnInit } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialog,
} from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { AddParticipantFormationComponent } from '../add-participant-formation/add-participant-formation.component';

@Component({
  selector: 'app-trainings-details',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './trainings-details.component.html',
  styleUrl: './trainings-details.component.scss',
})
export class TrainingsDetailsComponent implements OnInit {
  formation: any = null;
  participants: any[] = [];
  loading = false;

  displayedColumns = ['photo', 'nom', 'fonction', 'status', 'actions'];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private service: PublicServiceService,
    private dialogRef: MatDialogRef<TrainingsDetailsComponent>,
    private dialog: MatDialog,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.loadDetails();
  }

  loadDetails(): void {
    this.loading = true;
    // Si data est un objet formation complet ou juste un id
    const formationId = this.data?.id || this.data;

    this.service.getInURL('gestion', 'formations', formationId).subscribe({
      next: (res: any) => {
        this.formation = res.data || res;
        this.participants = this.formation.participants || [];
        this.loading = false;
      },
      error: (err) => {
        console.error('Erreur chargement formation', err);
        this.toastr.error('Erreur lors du chargement');
        this.loading = false;
      },
    });
  }

  addParticipant(): void {
    const existingIds = this.participants.map((p: any) => p.id || p.employee_id);

    this.dialog.open(AddParticipantFormationComponent, {
      width: '500px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      data: {
        formation: this.formation,
        existingParticipantIds: existingIds
      }
    }).afterClosed().subscribe(result => {
      if (result) {
        this.loadDetails();
      }
    });
  }

  // Toggle status du participant (encours → terminé)
  toggleParticipantStatus(participant: any): void {
    const participationId = participant.pivot?.id || participant.participation_id;

    if (!participationId) {
      this.toastr.error('ID de participation non trouvé');
      return;
    }

    this.service.updateByURL('gestion', 'employees-formations/status', participationId, {}).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success(res.message || 'Statut mis à jour');
          this.loadDetails();
        } else {
          this.toastr.error(res.message || 'Erreur lors de la mise à jour');
        }
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de la mise à jour');
      },
    });
  }

  // Supprimer un participant
  removeParticipant(participant: any): void {
    const participationId = participant.pivot?.id || participant.participation_id;

    if (!participationId) {
      this.toastr.error('ID de participation non trouvé');
      return;
    }

    if (!confirm(`Retirer ${participant.prenom} ${participant.nom} de cette formation ?`)) {
      return;
    }

    this.service.delete('gestion', 'employees-formations', participationId).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success(res.message || 'Participant retiré');
          this.loadDetails();
        } else {
          this.toastr.error(res.message || 'Erreur lors de la suppression');
        }
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de la suppression');
      },
    });
  }

  getParticipantStatus(participant: any): boolean {
    // status dans pivot: false = encours, true = terminé
    return participant.pivot?.status || participant.status || false;
  }

  // Vérifie si la formation est dépassée (encours mais date_fin passée)
  isFormationOverdue(): boolean {
    if (!this.formation || this.formation.status !== 'encours') return false;
    if (!this.formation.date_fin) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateFin = new Date(this.formation.date_fin);

    return dateFin < today;
  }

  getStatusLabel(participant: any): string {
    const isCompleted = this.getParticipantStatus(participant);

    if (isCompleted) {
      return 'Terminé';
    }

    // Si pas terminé et formation dépassée
    if (this.isFormationOverdue()) {
      return 'Dépassé';
    }

    return 'En cours';
  }

  getStatusClass(participant: any): string {
    const isCompleted = this.getParticipantStatus(participant);

    if (isCompleted) {
      return 'status-completed';
    }

    // Si pas terminé et formation dépassée
    if (this.isFormationOverdue()) {
      return 'status-overdue';
    }

    return 'status-progress';
  }

  getInitials(participant: any): string {
    const first = participant.prenom?.charAt(0) || '';
    const last = participant.nom?.charAt(0) || '';
    return (first + last).toUpperCase();
  }

  getFormationStatusLabel(): string {
    switch (this.formation?.status) {
      case 'en attente': return 'En attente';
      case 'encours': return 'En cours';
      case 'terminer': return 'Terminée';
      case 'annuler': return 'Annulée';
      default: return 'Non défini';
    }
  }

  getFormationStatusClass(): string {
    switch (this.formation?.status) {
      case 'en attente': return 'badge-warning';
      case 'encours': return 'badge-info';
      case 'terminer': return 'badge-success';
      case 'annuler': return 'badge-secondary';
      default: return 'badge-secondary';
    }
  }

  close(): void {
    this.dialogRef.close(true);
  }
}
