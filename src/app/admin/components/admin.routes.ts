import { Routes } from '@angular/router';

// Dashboard & Analytics
import { DashboardComponent } from './dashboard/dashboard.component';
import { AnalyticsComponent } from './analytics/analytics.component';

// Personnel
import { EmployeesComponent } from './personnel/employees/employees.component';
import { ContractsComponent } from './personnel/contracts/contracts.component';
import { DetailEmployerComponent } from './personnel/detail-employer/detail-employer.component';

// Temps & Présences
import { AttendanceComponent } from './time/attendance/attendance.component';
import { LeaveComponent } from './time/leave/leave.component';

// Performance
import { ReviewsComponent } from './performance/reviews/reviews.component';

// Paie
import { PayslipsComponent } from './payroll/payslips/payslips.component';

// Administration
import { UsersComponent } from './applications/users/users.component';
import { DepartementComponent } from './applications/departement/departement.component';
import { PostesComponent } from './applications/postes/postes.component';
import { EmploieStatusComponent } from './applications/emploie-status/emploie-status.component';
import { SettingsComponent } from './applications/settings/settings.component';
import { GestionFormationComponent } from './operations/gestion-formation/gestion-formation.component';
import { SanctionsComponent } from './operations/sanctions/sanctions.component';
import { ProjectsComponent } from './operations/projects/projects.component';
import { TypeSanctionsComponent } from './applications/type-sanctions/type-sanctions.component';
import { ListTimeAttendanceComponent } from './time/list-time-attendance/list-time-attendance.component';
import { PermissionEtCommissionComponent } from './time/permission-et-commission/permission-et-commission.component';

// Account
import { GlobalSettingsComponent } from './account/global-settings/global-settings.component';

export const ADMIN_ROUTES: Routes = [
  { path: '', redirectTo: 'sgrh/dashboard', pathMatch: 'full' },

  // Tableau de bord & Analytique
  { path: 'dashboard', component: DashboardComponent },
  { path: 'analytics-kpis', component: AnalyticsComponent },

  // Personnel
  { path: 'hr-employees', component: EmployeesComponent },
  { path: 'hr-employees/:id', component: DetailEmployerComponent },
  { path: 'hr-contracts', component: ContractsComponent },

  // Gestion des présences & temps
  { path: 'time-attendance', component: AttendanceComponent },
  { path: 'list-time-attendance', component: ListTimeAttendanceComponent },
  { path: 'list-commission', component: PermissionEtCommissionComponent },
  { path: 'time-leave', component: LeaveComponent },

  // Évaluations (performance)
  { path: 'perf-reviews', component: ReviewsComponent },

  // Paie
  { path: 'payroll-payslips', component: PayslipsComponent },

  // Operations
  { path: 'hr-sanctions', component: SanctionsComponent },
  { path: 'hr-training', component: GestionFormationComponent },
  { path: 'hr-projects', component: ProjectsComponent },

  // Administration
  { path: 'admin-users', component: UsersComponent },

  // Departement
  { path: 'settings/department', component: DepartementComponent },
  { path: 'settings/postes', component: PostesComponent },
  { path: 'settings/status', component: EmploieStatusComponent },
  { path: 'settings/sanctions', component: TypeSanctionsComponent },
  { path: 'settings/global', component: SettingsComponent },

  // Account
  { path: 'account/settings', component: GlobalSettingsComponent },
];
