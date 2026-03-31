import { Component, ElementRef, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent {
  formLogin: FormGroup;
  loading = false;
  hidePassword = true;

  @ViewChild('telephoneInput') telephoneInput!: ElementRef<HTMLInputElement>;
  @ViewChild('passwordInput') passwordInput!: ElementRef<HTMLInputElement>;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private router: Router,
    private toastr: ToastrService
  ) {
    this.formLogin = this.fb.group({
      telephone: ['', [Validators.required, Validators.minLength(9)]],
      password: ['', [Validators.required, Validators.minLength(4)]],
    });

    // Redirection si déjà connecté
    if (localStorage.getItem('token')) {
      this.router.navigate(['/apps']);
    }
  }

  // Gestion de la touche Enter
  onEnterPress(currentField: 'telephone' | 'password'): void {
    const telephoneControl = this.formLogin.get('telephone');
    const passwordControl = this.formLogin.get('password');

    // Marquer tous les champs comme touchés pour afficher les erreurs
    this.formLogin.markAllAsTouched();

    // Vérifier le champ téléphone
    if (telephoneControl?.invalid) {
      this.telephoneInput?.nativeElement?.focus();
      return;
    }

    // Vérifier le champ mot de passe
    if (passwordControl?.invalid) {
      this.passwordInput?.nativeElement?.focus();
      return;
    }

    // Tous les champs sont valides, soumettre le formulaire
    this.onSubmit();
  }

  onSubmit(): void {
    if (this.formLogin.invalid) {
      this.toastr.warning(
        'Veuillez remplir tous les champs correctement.',
        'Formulaire incomplet'
      );
      return;
    }

    this.loading = true;

    this.api.create('auth', 'login', this.formLogin.value).subscribe({
      next: (res: any) => {
        console.log(res);
        if (res?.status === 1) {
          // ✅ Enregistrer le token
          localStorage.setItem('token', res.token);

          // ✅ Enregistrer les données utilisateur
          if (res.data?.user) {
            localStorage.setItem('user', JSON.stringify(res.data.user));
          }

          // ✅ Enregistrer les paramètres de l'application
          if (res.data?.settings) {
            localStorage.setItem('app_settings', JSON.stringify(res.data.settings));
          }

          this.toastr.success(res.message, 'Bienvenue !');
          this.router.navigate(['/apps']);
        } else {
          this.toastr.error(
            res.message || 'Identifiants incorrects ❌',
            'Erreur'
          );
          this.loading = false;
        }
      },
      error: (err) => {
        console.error('Erreur API :', err.error);
        this.toastr.error(
          'Erreur de connexion au serveur verifiez vos informations... ? 🚫',
          'Authentification Error!'
        );
        this.loading = false;
      },
    });
  }
}
