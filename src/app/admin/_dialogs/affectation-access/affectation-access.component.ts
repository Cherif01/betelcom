import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';

interface ModuleAccess {
  id: number;
  name: string;
  code: string;
  permissions: { read: boolean; write: boolean; delete: boolean };
}

@Component({
  selector: 'app-affectation-access',
  imports: [SHARED_IMPORTS],
  templateUrl: './affectation-access.component.html',
  styleUrl: './affectation-access.component.scss',
})
export class AffectationAccessComponent implements OnInit {
  user: any;
  modules: ModuleAccess[] = [];
  roles: any[] = [];
  loading = false;
  saving = false;

  selectedRole = '';

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<AffectationAccessComponent>,
    private api: PublicServiceService,
    private toastr: ToastrService
  ) {
    this.user = data.user || {};
  }

  ngOnInit(): void {
    this.loadModules();
    this.loadRoles();
  }

  loadModules(): void {
    // Modules par défaut - à remplacer par un appel API
    this.modules = [
      { id: 1, name: 'Dashboard', code: 'dashboard', permissions: { read: true, write: false, delete: false } },
      { id: 2, name: 'Employés', code: 'employees', permissions: { read: true, write: true, delete: false } },
      { id: 3, name: 'Paie', code: 'payroll', permissions: { read: true, write: false, delete: false } },
      { id: 4, name: 'Présences', code: 'attendance', permissions: { read: true, write: true, delete: false } },
      { id: 5, name: 'Congés', code: 'leave', permissions: { read: true, write: true, delete: true } },
      { id: 6, name: 'Paramètres', code: 'settings', permissions: { read: false, write: false, delete: false } },
    ];
  }

  loadRoles(): void {
    this.api.getall('settings', 'roles').subscribe({
      next: (res) => {
        this.roles = res.data || [];
      },
      error: () => {
        this.roles = [
          { id: 1, name: 'Super Admin' },
          { id: 2, name: 'Admin' },
          { id: 3, name: 'Manager RH' },
          { id: 4, name: 'Utilisateur' },
        ];
      },
    });
  }

  getInitials(name: string): string {
    if (!name) return 'U';
    return name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase();
  }

  toggleAllRead(event: any): void {
    const checked = event.checked;
    this.modules.forEach((m) => (m.permissions.read = checked));
  }

  toggleAllWrite(event: any): void {
    const checked = event.checked;
    this.modules.forEach((m) => (m.permissions.write = checked));
  }

  toggleAllDelete(event: any): void {
    const checked = event.checked;
    this.modules.forEach((m) => (m.permissions.delete = checked));
  }

  save(): void {
    this.saving = true;
    const payload = {
      userId: this.user.id,
      role: this.selectedRole,
      modules: this.modules.map((m) => ({
        code: m.code,
        permissions: m.permissions,
      })),
    };

    // Simuler l'enregistrement - à remplacer par un appel API
    setTimeout(() => {
      this.saving = false;
      this.toastr.success('Accès mis à jour avec succès', 'Succès');
      this.dialogRef.close(payload);
    }, 800);
  }

  close(): void {
    this.dialogRef.close();
  }
}
