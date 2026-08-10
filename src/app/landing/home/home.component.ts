import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterModule } from '@angular/router';
import { AuthServiceService } from '../../admin/services/auth/auth-service.service';
import { PublicServiceService } from '../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent implements OnInit {
  isLoggedIn  = false;
  authLoading = true;
  _USER_AUTH_: any = null;
  nbService: any  = [];

  loginForm: FormGroup;
  loginLoading  = false;
  hidePassword  = true;

  quickLinks = [
    { label: 'Applications',        icon: 'apps',           path: '/apps',          always: true  },
    { label: 'Administration RH',   icon: 'admin_panel_settings', path: '/sgrh',    admin: true   },
    { label: 'Portail Validation',  icon: 'verified_user',  path: '/portail-admin', portail: true },
    { label: 'Gestion de Stock',    icon: 'inventory_2',    path: '/stock',         always: true  },
    { label: 'Gestion de Projets',  icon: 'folder_special', path: '/projet',        admin: true   },
  ];

  constructor(
    private router: Router,
    private authService: AuthServiceService,
    private api: PublicServiceService,
    private fb: FormBuilder,
    private toastr: ToastrService,
  ) {
    this.loginForm = this.fb.group({
      telephone: ['', [Validators.required, Validators.minLength(9)]],
      password:  ['', [Validators.required, Validators.minLength(4)]],
    });
  }

  ngOnInit(): void {
    this.checkLoginStatus();
    if (this.isLoggedIn) this.loadUserProfile();
  }

  checkLoginStatus(): void {
    if (this.authService.isLoggedIn()) {
      this.isLoggedIn = true;
    } else {
      this.isLoggedIn  = false;
      this.authLoading = false;
    }
  }

  loadUserProfile(): void {
    this.authService.getList('auth', 'users/auth').subscribe({
      next: (res: any) => {
        if (res?.data) {
          this._USER_AUTH_ = res.data;
          this.nbService   = res.data.services || [];
        }
        this.authLoading = false;
      },
      error: () => { this.authLoading = false; },
    });
  }

  get canAccessAdmin(): boolean {
    return !!this._USER_AUTH_ && this._USER_AUTH_.role !== 'user';
  }

  get canAccessPortail(): boolean {
    return Array.isArray(this.nbService) && this.nbService.length > 0;
  }

  get userInitials(): string {
    const n: string = this._USER_AUTH_?.name || '';
    return n.split(' ').map((w: string) => w[0] ?? '').join('').toUpperCase().substring(0, 2) || '?';
  }

  get userRoleLabel(): string {
    const r = this._USER_AUTH_?.role || '';
    const map: Record<string, string> = {
      super_admin: 'Super Administrateur',
      admin: 'Administrateur',
      user: 'Utilisateur',
    };
    return map[r] || r;
  }

  onlyNumbers(event: KeyboardEvent): boolean {
    const c = event.which ?? event.keyCode;
    if (c >= 48 && c <= 57) return true;
    event.preventDefault();
    return false;
  }

  onSubmitLogin(): void {
    if (this.loginForm.invalid) { this.loginForm.markAllAsTouched(); return; }

    this.loginLoading = true;
    this.api.create('auth', 'login', this.loginForm.value).subscribe({
      next: (res: any) => {
        if (res?.status === 1) {
          localStorage.setItem('token', res.token);
          if (res.data?.user)     localStorage.setItem('user',         JSON.stringify(res.data.user));
          if (res.data?.settings) localStorage.setItem('app_settings', JSON.stringify(res.data.settings));
          this.toastr.success(res.message || 'Connexion réussie', 'Bienvenue !');
          this.router.navigate(['/apps']);
        } else {
          this.toastr.error(res.message || 'Identifiants incorrects', 'Erreur');
          this.loginLoading = false;
        }
      },
      error: () => {
        this.toastr.error('Erreur de connexion au serveur', 'Erreur');
        this.loginLoading = false;
      },
    });
  }

  isLinkVisible(link: any): boolean {
    if (link.always)   return true;
    if (link.admin)    return this.canAccessAdmin;
    if (link.portail)  return this.canAccessPortail;
    return false;
  }

  navigateTo(path: string): void { this.router.navigate([path]); }

  logout(): void {
    localStorage.clear();
    this.isLoggedIn = false;
    this._USER_AUTH_ = null;
    this.nbService   = [];
    this.router.navigate(['/home']);
  }
}
