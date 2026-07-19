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
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';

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
  activeTab = 0;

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

  // Pour l'image de profil
  selectedFile: File | null = null;
  imagePreview: string | null = null;

  // Pour la signature
  signaturePreview: string | null = null;
  selectedSignatureFile: File | null = null;
  uploadingSignature = false;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private router: Router,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.loadUserProfile();
  }

  private loadUserProfile(): void {
    this.loading = true;
    this.service.getOne('auth', 'users/auth', false, false).subscribe({
      next: (res: any) => {
        this.currentUser = res.data || res;

        if (this.currentUser.image) {
          this.imagePreview = this.currentUser.image;
        }
        if (this.currentUser.signature) {
          this.signaturePreview = this.currentUser.signature;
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
    if (!this.currentUser?.name || !this.currentUser?.email) {
      this.toastr.warning('Veuillez remplir les champs obligatoires', 'Attention');
      return;
    }

    if (this.currentUser.name.length < 3) {
      this.toastr.warning('Le nom doit contenir au moins 3 caractères', 'Attention');
      return;
    }

    this.savingProfile = true;

    // Récupérer le role_id depuis roleUser.id
    const roleId = this.currentUser.roleUser?.id || this.currentUser.role_id;

    const payload: any = {
      name: this.currentUser.name.trim(),
      email: this.currentUser.email.trim(),
      telephone: this.currentUser.telephone || '',
      adresse: this.currentUser.adresse || '',
      role_id: roleId,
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

  // Formater la date de manière sécurisée
  formatDate(dateStr: string, format: 'short' | 'full' = 'full'): string {
    if (!dateStr) return '-';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '-';

      if (format === 'short') {
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${month}/${year}`;
      } else {
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
      }
    } catch {
      return '-';
    }
  }

  // ==================== GESTION DE LA SIGNATURE ====================
  onSignatureFileChange(event: any): void {
    if (event.target.files.length > 0) {
      const file = event.target.files[0];

      // Vérifier le type de fichier
      if (!file.type.startsWith('image/')) {
        this.toastr.error('Veuillez sélectionner une image', 'Erreur');
        return;
      }

      // Vérifier la taille (max 2 Mo)
      if (file.size > 2 * 1024 * 1024) {
        this.toastr.error('La signature ne doit pas dépasser 2 Mo', 'Erreur');
        return;
      }

      this.selectedSignatureFile = file;

      // Prévisualisation
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.signaturePreview = e.target.result;
      };
      reader.readAsDataURL(file);

      // Upload de la signature
      this.uploadSignature(file);
    }
  }

  private uploadSignature(file: File): void {
    // Vérifier que les données utilisateur sont disponibles
    if (!this.currentUser?.name || !this.currentUser?.email) {
      this.toastr.error('Données utilisateur non disponibles. Veuillez recharger la page.', 'Erreur');
      return;
    }

    const roleId = this.currentUser.roleUser?.id || this.currentUser.role_id;
    if (!roleId) {
      this.toastr.error('Rôle utilisateur non trouvé', 'Erreur');
      return;
    }

    this.uploadingSignature = true;
    const formData = new FormData();

    // Ajouter tous les champs requis avec les valeurs actuelles
    formData.append('name', this.currentUser.name.trim());
    formData.append('email', this.currentUser.email.trim());
    formData.append('telephone', this.currentUser.telephone || '');
    formData.append('adresse', this.currentUser.adresse || '');
    formData.append('role_id', String(roleId));
    formData.append('signature', file);

    // Utiliser PUT pour l'upload de la signature
    this.service.updateWithFormDataPUT('settings', 'users', this.currentUser.id, formData).subscribe({
      next: (res: any) => {
        this.uploadingSignature = false;
        if (res.status === 1 || res.success) {
          this.toastr.success('Signature mise à jour avec succès', 'Succès');
          this.loadUserProfile();
        } else {
          this.toastr.error(res.message || 'Erreur lors de la mise à jour', 'Erreur');
        }
      },
      error: (err) => {
        this.uploadingSignature = false;
        this.toastr.error(err.error?.message || 'Erreur lors du téléchargement de la signature', 'Erreur');
      },
    });
  }

  removeSignature(): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '400px',
      data: {
        title: 'Supprimer la signature',
        message: 'Êtes-vous sûr de vouloir supprimer votre signature ?',
        messageYes: 'Supprimer',
        messageNo: 'Annuler'
      }
    });

    dialogRef.afterClosed().subscribe((result: boolean) => {
      if (result) {
        this.uploadingSignature = true;

        this.service.modificationAvecID_user('settings', 'users', this.currentUser.id, { signature: null }).subscribe({
          next: (res: any) => {
            this.uploadingSignature = false;
            if (res.status === 1 || res.success) {
              this.signaturePreview = null;
              this.selectedSignatureFile = null;
              this.toastr.success('Signature supprimée', 'Succès');
              this.loadUserProfile();
            } else {
              this.toastr.error(res.message || 'Erreur lors de la suppression', 'Erreur');
            }
          },
          error: (err) => {
            this.uploadingSignature = false;
            this.toastr.error(err.error?.message || 'Erreur lors de la suppression', 'Erreur');
          },
        });
      }
    });
  }

  // Réinitialiser les champs du mot de passe
  resetPasswordFields(): void {
    this.current_password = '';
    this.new_password = '';
    this.new_password_confirmation = '';
  }

}
