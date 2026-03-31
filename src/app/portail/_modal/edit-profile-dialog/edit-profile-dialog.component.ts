import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-edit-profile-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './edit-profile-dialog.component.html',
  styleUrls: ['./edit-profile-dialog.component.scss'],
})
export class EditProfileDialogComponent {
  user: any;
  saving = false;

  constructor(
    private dialogRef: MatDialogRef<EditProfileDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {
    this.user = { ...data };
  }

  save(): void {
    if (!this.user.name || !this.user.email) {
      this.toastr.warning('Veuillez remplir les champs obligatoires', 'Attention');
      return;
    }

    this.saving = true;

    const payload = {
      name: this.user.name,
      email: this.user.email,
      telephone: this.user.telephone || '',
      adresse: this.user.adresse || '',
    };

    this.service.modificationAvecID_user('settings', 'users', this.user.id, payload).subscribe({
      next: (res: any) => {
        this.saving = false;
        if (res.status === 1 || res.success) {
          this.toastr.success('Profil mis à jour avec succès', 'Succès');
          this.dialogRef.close(true);
        } else {
          this.toastr.error(res.message || 'Échec de la mise à jour', 'Erreur');
        }
      },
      error: (err) => {
        this.saving = false;
        this.toastr.error(err.error?.message || 'Erreur lors de la mise à jour', 'Erreur');
      },
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }
}
