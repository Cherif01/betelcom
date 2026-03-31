import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { MatDialog, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';

interface Activity {
  type: 'login' | 'update' | 'security' | 'info';
  icon: string;
  title: string;
  time: string;
}

@Component({
  selector: 'app-profile-user',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatDialogModule,
  ],
  templateUrl: './profile-user.component.html',
  styleUrls: ['./profile-user.component.scss'],
})
export class ProfileUserComponent implements OnInit {
  admin: any = {};

  current_password = '';
  new_password = '';
  new_password_confirmation = '';

  // Password visibility toggles
  hideCurrentPwd = true;
  hideNewPwd = true;
  hideConfirmPwd = true;

  // Loading states
  saving = false;
  changingPwd = false;

  // Activity
  recentActivities: Activity[] = [];
  deviceInfo = '';
  sessionDuration = '';

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private router: Router,
    private dialog: MatDialog,
    private dialogRef: MatDialogRef<ProfileUserComponent>
  ) {}

  ngOnInit(): void {
    this.loadProfile();
    this.loadActivities();
    this.getDeviceInfo();
    this.calculateSessionDuration();
  }

  loadProfile() {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.admin = res.data || res;
      },
      error: (err) => {
        this.toastr.error('Impossible de charger le profil.', 'Erreur');
        console.error(err);
      },
    });
  }

  loadActivities() {
    // Simuler des activités récentes - à remplacer par un appel API
    this.recentActivities = [
      { type: 'login', icon: 'login', title: 'Connexion réussie', time: 'Aujourd\'hui à 08:30' },
      { type: 'update', icon: 'edit', title: 'Profil mis à jour', time: 'Hier à 14:22' },
      { type: 'security', icon: 'security', title: 'Mot de passe modifié', time: 'Il y a 3 jours' },
    ];
  }

  getDeviceInfo() {
    const ua = navigator.userAgent;
    if (ua.includes('Windows')) {
      this.deviceInfo = 'Windows PC';
    } else if (ua.includes('Mac')) {
      this.deviceInfo = 'Mac';
    } else if (ua.includes('Linux')) {
      this.deviceInfo = 'Linux';
    } else if (ua.includes('iPhone') || ua.includes('iPad')) {
      this.deviceInfo = 'iOS';
    } else if (ua.includes('Android')) {
      this.deviceInfo = 'Android';
    } else {
      this.deviceInfo = 'Navigateur Web';
    }

    // Add browser info
    if (ua.includes('Chrome')) {
      this.deviceInfo += ' - Chrome';
    } else if (ua.includes('Firefox')) {
      this.deviceInfo += ' - Firefox';
    } else if (ua.includes('Safari')) {
      this.deviceInfo += ' - Safari';
    } else if (ua.includes('Edge')) {
      this.deviceInfo += ' - Edge';
    }
  }

  calculateSessionDuration() {
    const loginTime = localStorage.getItem('loginTime');
    if (loginTime) {
      const start = new Date(loginTime);
      const now = new Date();
      const diff = now.getTime() - start.getTime();
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

      if (hours > 0) {
        this.sessionDuration = `${hours}h ${minutes}min`;
      } else {
        this.sessionDuration = `${minutes} minutes`;
      }
    } else {
      this.sessionDuration = 'Session active';
    }
  }

  updateProfile() {
    this.saving = true;
    const payload = {
      name: this.admin.name,
      email: this.admin.email,
      telephone: this.admin.telephone,
      adresse: this.admin.adresse,
    };

    this.service
      .modificationAvecID_user('settings', 'users', this.admin.id, payload)
      .subscribe({
        next: (res: any) => {
          this.toastr.success('Profil mis à jour avec succès !', 'Succès');
          this.saving = false;
          this.loadProfile();
        },
        error: (err: any) => {
          this.toastr.error('Échec de la mise à jour du profil.', 'Erreur');
          this.saving = false;
          console.error(err);
        },
      });
  }

  changePassword() {
    if (
      !this.current_password ||
      !this.new_password ||
      !this.new_password_confirmation
    ) {
      this.toastr.warning('Veuillez remplir tous les champs requis.', 'Attention');
      return;
    }

    if (this.new_password !== this.new_password_confirmation) {
      this.toastr.error('Les mots de passe ne correspondent pas.', 'Erreur');
      return;
    }

    this.changingPwd = true;
    const payload = {
      current_password: this.current_password,
      new_password: this.new_password,
      new_password_confirmation: this.new_password_confirmation,
    };

    this.service
      .modificationSansID_user('settings', 'users/password', payload)
      .subscribe({
        next: (response: any) => {
          this.changingPwd = false;
          if (response.status === 1) {
            this.toastr.success(response.message, 'Succès');
            localStorage.clear();
            sessionStorage.clear();
            this.dialogRef.close();
            this.router.navigate(['/auth']);
          } else {
            this.toastr.error(response.message || 'Erreur inattendue', 'Erreur');
          }
        },
        error: (err: any) => {
          this.changingPwd = false;
          this.toastr.error('Échec du changement de mot de passe.', 'Erreur');
          console.error(err);
        },
      });
  }

  onAvatarChange(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.toastr.error('La taille du fichier ne doit pas dépasser 5 Mo', 'Erreur');
        return;
      }

      const formData = new FormData();
      formData.append('image', file);

      this.service.create('auth', 'users/upload-avatar', formData).subscribe({
        next: (res: any) => {
          this.toastr.success('Photo de profil mise à jour');
          this.loadProfile();
        },
        error: (err) => {
          this.toastr.error('Erreur lors du téléchargement de la photo');
        },
      });
    }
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
      case 'weak':
        return 'Faible';
      case 'medium':
        return 'Moyen';
      case 'strong':
        return 'Fort';
      default:
        return '';
    }
  }
}
