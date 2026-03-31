import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-change-password-dialog',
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
  templateUrl: './change-password-dialog.component.html',
  styleUrls: ['./change-password-dialog.component.scss'],
})
export class ChangePasswordDialogComponent {
  current_password = '';
  new_password = '';
  new_password_confirmation = '';
  saving = false;

  hideCurrentPwd = true;
  hideNewPwd = true;
  hideConfirmPwd = true;

  constructor(
    private dialogRef: MatDialogRef<ChangePasswordDialogComponent>,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  save(): void {
    if (!this.current_password || !this.new_password || !this.new_password_confirmation) {
      this.toastr.warning('Veuillez remplir tous les champs', 'Attention');
      return;
    }

    if (this.new_password.length < 6) {
      this.toastr.warning('Le mot de passe doit contenir au moins 6 caractères', 'Attention');
      return;
    }

    if (this.new_password !== this.new_password_confirmation) {
      this.toastr.error('Les mots de passe ne correspondent pas', 'Erreur');
      return;
    }

    this.saving = true;

    const payload = {
      current_password: this.current_password,
      new_password: this.new_password,
      new_password_confirmation: this.new_password_confirmation,
    };

    this.service.modificationSansID_user('settings', 'users/password', payload).subscribe({
      next: (res: any) => {
        this.saving = false;
        if (res.status === 1 || res.success) {
          this.toastr.success('Mot de passe modifié avec succès. Vous allez être déconnecté.', 'Succès');
          setTimeout(() => {
            this.dialogRef.close({ logout: true });
          }, 1500);
        } else {
          this.toastr.error(res.message || 'Échec du changement de mot de passe', 'Erreur');
        }
      },
      error: (err) => {
        this.saving = false;
        this.toastr.error(err.error?.message || 'Erreur lors du changement de mot de passe', 'Erreur');
      },
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }

  getPasswordStrength(): string {
    const pwd = this.new_password;
    if (!pwd) return '';

    let strength = 0;
    if (pwd.length >= 6) strength++;
    if (pwd.length >= 10) strength++;
    if (/[A-Z]/.test(pwd)) strength++;
    if (/[0-9]/.test(pwd)) strength++;
    if (/[^A-Za-z0-9]/.test(pwd)) strength++;

    if (strength <= 2) return 'weak';
    if (strength <= 3) return 'medium';
    return 'strong';
  }

  getPasswordStrengthText(): string {
    const strength = this.getPasswordStrength();
    switch (strength) {
      case 'weak': return 'Faible';
      case 'medium': return 'Moyen';
      case 'strong': return 'Fort';
      default: return '';
    }
  }

  get canSave(): boolean {
    return (
      this.current_password.length > 0 &&
      this.new_password.length >= 6 &&
      this.new_password === this.new_password_confirmation
    );
  }
}
