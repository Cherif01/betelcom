import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';

interface UserAccess {
  module: string;
  permissions: string[];
}

@Component({
  selector: 'app-view-user-info',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatTabsModule,
    MatChipsModule,
    MatDividerModule,
    MatTooltipModule,
  ],
  templateUrl: './view-user-info.component.html',
  styleUrls: ['./view-user-info.component.scss'],
})
export class ViewUserInfoComponent implements OnInit {
  user: any;
  userAccess: UserAccess[] = [];
  createdDate = '';
  lastLogin = '';

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<ViewUserInfoComponent>
  ) {
    this.user = data.user || {};
  }

  ngOnInit(): void {
    this.formatDates();
    this.loadUserAccess();
  }

  formatDates(): void {
    if (this.user.created_at) {
      this.createdDate = new Date(this.user.created_at).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    }
    if (this.user.last_login) {
      this.lastLogin = new Date(this.user.last_login).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }

  loadUserAccess(): void {
    // Simuler les accès - à remplacer par un appel API
    this.userAccess = [
      { module: 'Dashboard', permissions: ['Lecture', 'Ecriture'] },
      { module: 'Employés', permissions: ['Lecture', 'Ecriture', 'Suppression'] },
      { module: 'Paie', permissions: ['Lecture'] },
      { module: 'Présences', permissions: ['Lecture', 'Ecriture'] },
    ];
  }

  getRoleClass(role: string): string {
    const r = role?.toLowerCase() || '';
    if (r.includes('admin') || r.includes('super')) return 'role-admin';
    if (r.includes('manager') || r.includes('rh')) return 'role-manager';
    return 'role-user';
  }

  getStatusClass(status: string | number): string {
    if (status === 1 || status === 'actif' || status === 'active') return 'status-active';
    return 'status-inactive';
  }

  getStatusLabel(status: string | number): string {
    if (status === 1 || status === 'actif' || status === 'active') return 'Actif';
    return 'Inactif';
  }

  getInitials(name: string): string {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  close(): void {
    this.dialogRef.close();
  }

  onEdit(): void {
    this.dialogRef.close({ action: 'edit', user: this.user });
  }

  onManageAccess(): void {
    this.dialogRef.close({ action: 'access', user: this.user });
  }
}
