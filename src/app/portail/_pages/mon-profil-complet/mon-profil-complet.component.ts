import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

interface MenuSection {
  id: string;
  icon: string;
  label: string;
}

@Component({
  selector: 'app-mon-profil-complet',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  templateUrl: './mon-profil-complet.component.html',
  styleUrls: ['./mon-profil-complet.component.scss']
})
export class MonProfilCompletComponent implements OnInit {
  loading = true;
  employee: any = null;
  userAuth: any = null;
  activeSection = 'overview';
  mobileMenuOpen = false;

  pointages: any[] = [];
  conges: any[] = [];
  paies: any[] = [];
  missions: any[] = [];
  formations: any[] = [];

  menuSections: MenuSection[] = [
    { id: 'overview', icon: 'dashboard', label: 'Apercu' },
    { id: 'info', icon: 'person', label: 'Mes Infos' },
    { id: 'contrat', icon: 'assignment', label: 'Mon Contrat' },
    { id: 'pointages', icon: 'access_time', label: 'Mes Presences' },
    { id: 'conges', icon: 'beach_access', label: 'Mes Conges' },
    { id: 'paies', icon: 'payments', label: 'Mes Salaires' },
    { id: 'missions', icon: 'flight_takeoff', label: 'Mes Missions' },
    { id: 'formations', icon: 'school', label: 'Mes Formations' }
  ];

  avatarDefault = 'assets/images/avatar-default.png';

  constructor(
    private router: Router,
    private service: PublicServiceService
  ) {}

  ngOnInit(): void {
    this.loadUserProfile();
  }

  loadUserProfile(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.userAuth = res.data;
        const employeeId = this.userAuth?.employee?.id || this.userAuth?.employee_id;
        if (employeeId) {
          this.loadEmployeeData(employeeId);
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  loadEmployeeData(employeeId: number): void {
    this.service.getOne('rh', `employees/${employeeId}`).subscribe({
      next: (res: any) => {
        this.employee = res.data;
        this.loadRelatedData(employeeId);
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  loadRelatedData(employeeId: number): void {
    this.service.getall('rh', `pointages/employee/${employeeId}`).subscribe({
      next: (res: any) => this.pointages = res.data || [],
      error: () => this.pointages = []
    });

    this.service.getall('rh', `holidays/employee/${employeeId}`).subscribe({
      next: (res: any) => this.conges = res.data || [],
      error: () => this.conges = []
    });

    this.service.getall('rh', `paies/employee/${employeeId}`).subscribe({
      next: (res: any) => this.paies = res.data || [],
      error: () => this.paies = []
    });

    this.service.getall('rh', `missions/employee/${employeeId}`).subscribe({
      next: (res: any) => this.missions = res.data || [],
      error: () => this.missions = []
    });

    this.service.getall('rh', `formations/employee/${employeeId}`).subscribe({
      next: (res: any) => {
        this.formations = res.data || [];
        this.loading = false;
      },
      error: () => {
        this.formations = [];
        this.loading = false;
      }
    });
  }

  setSection(sectionId: string): void {
    this.activeSection = sectionId;
    this.mobileMenuOpen = false;
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  goBack(): void {
    this.router.navigate(['/portail-admin/dashboard']);
  }

  getAnciennete(): { years: number; months: number } {
    if (!this.employee?.date_embauche) return { years: 0, months: 0 };
    const start = new Date(this.employee.date_embauche);
    const now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    if (months < 0) {
      years--;
      months += 12;
    }
    return { years, months };
  }

  getStatusClass(status: string): string {
    const s = (status || '').toLowerCase();
    if (s.includes('approuv') || s.includes('valid') || s.includes('accept') || s === 'actif') return 'success';
    if (s.includes('attente') || s.includes('pending') || s.includes('en cours')) return 'warning';
    if (s.includes('rejet') || s.includes('refus') || s.includes('annul')) return 'danger';
    return '';
  }

  getBadgeCount(sectionId: string): number {
    switch (sectionId) {
      case 'pointages': return this.pointages.length;
      case 'conges': return this.conges.length;
      case 'paies': return this.paies.length;
      case 'missions': return this.missions.length;
      case 'formations': return this.formations.length;
      default: return 0;
    }
  }
}
