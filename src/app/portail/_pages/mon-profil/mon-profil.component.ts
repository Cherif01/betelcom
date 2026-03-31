import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-mon-profil',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatTabsModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
  ],
  templateUrl: './mon-profil.component.html',
  styleUrls: ['./mon-profil.component.scss'],
})
export class MonProfilComponent implements OnInit {
  currentUser: any = {};
  loading = true;

  // Pour la modification du profil
  savingProfile = false;

  // Pour le changement de mot de passe
  current_password = '';
  new_password = '';
  new_password_confirmation = '';
  changingPassword = false;

  // Visibilité des mots de passe
  hideCurrentPwd = true;
  hideNewPwd = true;
  hideConfirmPwd = true;

  // Pour l'image
  selectedFile: File | null = null;
  imagePreview: string | null = null;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadUserProfile();
  }

  private loadUserProfile(): void {
    this.loading = true;
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.currentUser = res.data || res;
        if (this.currentUser.image) {
          this.imagePreview = this.currentUser.image;
        }
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.toastr.error('Erreur lors du chargement du profil', 'Erreur');
      },
    });
  }

  // ==================== MISE À JOUR DU PROFIL ====================
  updateProfile(): void {
    if (!this.currentUser.name || !this.currentUser.email) {
      this.toastr.warning('Veuillez remplir les champs obligatoires', 'Attention');
      return;
    }

    this.savingProfile = true;

    const payload = {
      name: this.currentUser.name,
      email: this.currentUser.email,
      telephone: this.currentUser.telephone || '',
      adresse: this.currentUser.adresse || '',
    };

    this.service.modificationAvecID_user('settings', 'users', this.currentUser.id, payload).subscribe({
      next: (res: any) => {
        this.savingProfile = false;
        if (res.status === 1 || res.success) {
          this.toastr.success('Profil mis à jour avec succès', 'Succès');
          this.loadUserProfile();
        } else {
          this.toastr.error(res.message || 'Échec de la mise à jour', 'Erreur');
        }
      },
      error: (err) => {
        this.savingProfile = false;
        this.toastr.error(err.error?.message || 'Erreur lors de la mise à jour', 'Erreur');
      },
    });
  }

  // ==================== CHANGEMENT DE MOT DE PASSE ====================
  changePassword(): void {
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

    this.changingPassword = true;

    const payload = {
      current_password: this.current_password,
      new_password: this.new_password,
      new_password_confirmation: this.new_password_confirmation,
    };

    this.service.modificationSansID_user('settings', 'users/password', payload).subscribe({
      next: (res: any) => {
        this.changingPassword = false;
        if (res.status === 1 || res.success) {
          this.toastr.success('Mot de passe modifié avec succès. Vous allez être déconnecté.', 'Succès');
          // Déconnexion après changement de mot de passe
          setTimeout(() => {
            localStorage.clear();
            sessionStorage.clear();
            this.router.navigate(['/auth']);
          }, 2000);
        } else {
          this.toastr.error(res.message || 'Échec du changement de mot de passe', 'Erreur');
        }
      },
      error: (err) => {
        this.changingPassword = false;
        this.toastr.error(err.error?.message || 'Erreur lors du changement de mot de passe', 'Erreur');
      },
    });
  }

  // ==================== UPLOAD IMAGE ====================
  onFileChange(event: any): void {
    if (event.target.files.length > 0) {
      const file = event.target.files[0];

      if (file.size > 1024 * 1024) {
        this.toastr.error('L\'image ne doit pas dépasser 1 Mo', 'Erreur');
        return;
      }

      this.selectedFile = file;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.imagePreview = e.target.result;
      };
      reader.readAsDataURL(file);

      // Upload immédiat de l'image
      this.uploadAvatar(file);
    }
  }

  private uploadAvatar(file: File): void {
    const formData = new FormData();
    formData.append('image', file);

    this.service.create('auth', 'users/upload-avatar', formData).subscribe({
      next: () => {
        this.toastr.success('Photo de profil mise à jour', 'Succès');
        this.loadUserProfile();
      },
      error: () => {
        this.toastr.error('Erreur lors du téléchargement de la photo', 'Erreur');
      },
    });
  }

  // ==================== UTILITAIRES ====================
  getInitials(): string {
    if (!this.currentUser?.name) return '?';
    return this.currentUser.name
      .split(' ')
      .map((n: string) => n.charAt(0).toUpperCase())
      .slice(0, 2)
      .join('');
  }

  getRoleName(): string {
    return this.currentUser?.roleUser?.name || this.currentUser?.role?.name || this.currentUser?.role || 'Utilisateur';
  }

  getServiceName(): string {
    if (this.currentUser?.services && this.currentUser.services.length > 0) {
      return this.currentUser.services.map((s: any) => s.libelle).join(', ');
    }
    return 'Non assigné';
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

}
