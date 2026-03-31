import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-recherche-employer',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatInputModule
  ],
  templateUrl: './recherche-employer.component.html',
  styleUrls: ['./recherche-employer.component.scss']
})
export class RechercheEmployerComponent implements OnInit {
  loading = true;
  searching = false;
  canAccess = false;
  userAuth: any = null;

  searchQuery = '';
  employees: any[] = [];
  filteredEmployees: any[] = [];

  avatarDefault = 'assets/images/avatar-default.png';

  constructor(
    private router: Router,
    private service: PublicServiceService
  ) {}

  ngOnInit(): void {
    this.checkAccess();
  }

  checkAccess(): void {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        this.userAuth = res.data;
        const serviceName = (this.userAuth?.services?.[0]?.libelle ?? '').toUpperCase().trim();
        this.canAccess = ['DG', 'DGA', 'DIRECTION GENERALE', 'DIRECTEUR GENERAL'].includes(serviceName)
          || serviceName.startsWith('DG')
          || serviceName.includes('DIRECTION GENERAL');

        if (this.canAccess) {
          this.loadEmployees();
        } else {
          this.loading = false;
        }
      },
      error: () => {
        this.loading = false;
        this.canAccess = false;
      }
    });
  }

  loadEmployees(): void {
    this.service.getall('rh', 'employees').subscribe({
      next: (res: any) => {
        this.employees = res.data || [];
        this.filteredEmployees = [...this.employees];
        this.loading = false;
      },
      error: () => {
        this.employees = [];
        this.filteredEmployees = [];
        this.loading = false;
      }
    });
  }

  onSearch(): void {
    const query = this.searchQuery.toLowerCase().trim();
    if (!query) {
      this.filteredEmployees = [...this.employees];
      return;
    }

    this.filteredEmployees = this.employees.filter(emp =>
      (emp.nom?.toLowerCase().includes(query)) ||
      (emp.prenom?.toLowerCase().includes(query)) ||
      (emp.code_employee?.toLowerCase().includes(query)) ||
      (emp.telephone?.includes(query)) ||
      (emp.email?.toLowerCase().includes(query)) ||
      (emp.fonction?.libelle?.toLowerCase().includes(query)) ||
      (emp.departement?.libelle?.toLowerCase().includes(query))
    );
  }

  viewEmployee(employee: any): void {
    this.router.navigate(['/portail-admin/fiche-employer', employee.id]);
  }

  goBack(): void {
    this.router.navigate(['/portail-admin/dashboard']);
  }
}
