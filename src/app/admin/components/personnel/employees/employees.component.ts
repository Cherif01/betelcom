import { AfterViewInit, Component, ViewChild, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatDialog } from '@angular/material/dialog';
import { AddEmployerComponent } from '../../../_dialogs/add-employer/add-employer.component';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';
import { ToastrService } from 'ngx-toastr';
import { FichePosteComponent } from '../../../_dialogs/employer/fiche-poste/fiche-poste.component';
import { SmsSendingDialogComponent } from '../../../_dialogs/sms-sending-dialog/sms-sending-dialog.component';
import { AppSettingsService } from '../../../../shared/services/settings/app-settings.service';

export interface Pointage {
  heure_entree: string | null;
  debut_pause: string | null;
  fin_pause: string | null;
  heure_sortie: string | null;
  heure_travail: string;
  status_pointage: number;
}

export interface Employee {
  id: number;
  photo: string;
  prenom: string;
  nom: string;
  code_employee: string;
  telephone: string;
  email: string;
  etat: string;
  departements: any[];
  fonctions: any[];
  pointage?: Pointage;
  avatarSvg?: string;
}

@Component({
  selector: 'app-employees',
  imports: [SHARED_IMPORTS],
  templateUrl: './employees.component.html',
  styleUrl: './employees.component.scss',
})
export class EmployeesComponent implements OnInit, AfterViewInit, OnDestroy {
  displayedColumns: string[] = [
    'employe',
    'contact',
    'departement',
    'statut',
    'pointage',
    'Actions',
  ];

  dataSource = new MatTableDataSource<Employee>([]);
  allEmployees: Employee[] = [];

  // Stats
  stats = {
    total: 0,
    enService: 0,
    enConge: 0,
    enMission: 0,
    suspendus: 0,
    absents: 0,
    presents: 0
  };

  // Filters
  searchTerm = '';
  selectedStatus = '';
  selectedDepartment = '';
  departmentsList: any[] = [];

  // Mission presence
  pointingMissionnaires = false;

  // Export columns selection
  showExportPanel = false;
  exportOrientation: 'portrait' | 'landscape' = 'portrait';
  exportColumns = [
    { key: 'code_employee', label: 'Code Employé', checked: true },
    { key: 'prenom', label: 'Prénom', checked: true },
    { key: 'nom', label: 'Nom', checked: true },
    { key: 'telephone', label: 'Téléphone', checked: true },
    { key: 'email', label: 'Email', checked: true },
    { key: 'departement', label: 'Département', checked: true },
    { key: 'fonction', label: 'Fonction', checked: true },
    { key: 'etat', label: 'Statut', checked: true },
    { key: 'date_embauche', label: 'Date Embauche', checked: false },
    { key: 'nationality', label: 'Nationalité', checked: false },
    { key: 'ville', label: 'Ville', checked: false },
  ];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Heures de travail
  isWithinWorkHours = false;
  workHoursMessage = '';
  private workHoursCheckInterval: any;

  statuts = [
    { label: 'En service', value: 'En service', badgeClass: 'status-success' },
    { label: 'En congé', value: 'En congé', badgeClass: 'status-warning' },
    { label: 'En mission', value: 'En mission', badgeClass: 'status-info' },
    { label: 'En retraite', value: 'En retraite', badgeClass: 'status-secondary' },
    { label: 'Suspendu', value: 'Suspendu', badgeClass: 'status-danger' },
  ];

  constructor(
    private dialog: MatDialog,
    private toastr: ToastrService,
    private service: PublicServiceService,
    private router: Router,
    private appSettings: AppSettingsService,
  ) {}

  ngOnInit() {
    this.listeEmployer();
    this.loadDepartments();
    this.checkWorkHours();
    // Vérifier les heures de travail toutes les minutes
    this.workHoursCheckInterval = setInterval(() => this.checkWorkHours(), 60000);
  }

  ngOnDestroy() {
    if (this.workHoursCheckInterval) {
      clearInterval(this.workHoursCheckInterval);
    }
  }

  checkWorkHours() {
    this.isWithinWorkHours = this.appSettings.isWithinWorkHours();
    this.workHoursMessage = this.appSettings.getOutOfWorkHoursMessage();
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  loadDepartments() {
    this.service.getall('settings', 'departements').subscribe((res: any) => {
      this.departmentsList = res.data || [];
    });
  }

  listeEmployer() {
    this.service.getall('rh', 'employees').subscribe((response: any) => {
      this.allEmployees = (response.data || []).map((emp: Employee) => ({
        ...emp,
        avatarSvg: this.generateAvatarSvg(emp.prenom, emp.nom)
      }));
      this.dataSource.data = this.allEmployees;
      this.calculateStats(this.allEmployees);
    });
  }

  generateAvatarSvg(prenom: string, nom: string): string {
    const initials = `${(prenom || '').charAt(0)}${(nom || '').charAt(0)}`.toUpperCase();
    const colors = [
      { bg: '#6366f1', text: '#fff' },
      { bg: '#8b5cf6', text: '#fff' },
      { bg: '#ec4899', text: '#fff' },
      { bg: '#14b8a6', text: '#fff' },
      { bg: '#f59e0b', text: '#fff' },
      { bg: '#10b981', text: '#fff' },
      { bg: '#3b82f6', text: '#fff' },
      { bg: '#ef4444', text: '#fff' },
      { bg: '#06b6d4', text: '#fff' },
      { bg: '#84cc16', text: '#fff' }
    ];
    const hash = (prenom || '').length + (nom || '').length;
    const color = colors[hash % colors.length];

    return `data:image/svg+xml,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <rect width="100" height="100" rx="20" fill="${color.bg}"/>
        <text x="50" y="50" dy=".35em" text-anchor="middle"
              font-family="Arial, sans-serif" font-size="38" font-weight="600"
              fill="${color.text}">${initials}</text>
      </svg>
    `)}`;
  }

  calculateStats(employees: any[]) {
    this.stats.total = employees.length;
    this.stats.enService = employees.filter(e => e.etat === 'En service').length;
    this.stats.enConge = employees.filter(e => e.etat === 'En congé').length;
    this.stats.enMission = employees.filter(e => e.etat === 'En mission').length;
    this.stats.suspendus = employees.filter(e => e.etat === 'Suspendu').length;
    this.stats.absents = employees.filter(e => !e.pointage?.heure_entree).length;
    this.stats.presents = employees.filter(e => e.pointage?.heure_entree).length;
  }

  // Global search with space handling
  applyGlobalFilter() {
    this.applyAllFilters();
  }

  // Apply all filters (search + status + department)
  applyAllFilters() {
    let filtered = [...this.allEmployees];

    // Global search filter
    if (this.searchTerm.trim()) {
      const terms = this.searchTerm.toLowerCase().trim().split(/\s+/);
      filtered = filtered.filter(emp => {
        const searchableText = this.getSearchableText(emp).toLowerCase();
        return terms.every(term => searchableText.includes(term));
      });
    }

    // Status filter
    if (this.selectedStatus) {
      filtered = filtered.filter(emp => emp.etat === this.selectedStatus);
    }

    // Department filter
    if (this.selectedDepartment) {
      filtered = filtered.filter(emp => {
        return emp.departements?.some((d: any) =>
          d.departement?.id?.toString() === this.selectedDepartment
        );
      });
    }

    this.dataSource.data = filtered;
  }

  getSearchableText(emp: any): string {
    const parts = [
      emp.prenom,
      emp.nom,
      emp.code_employee,
      emp.telephone,
      emp.email,
      emp.etat,
      emp.ville,
      emp.nationality,
      ...(emp.departements?.map((d: any) => d.departement?.libelle) || []),
      ...(emp.fonctions?.map((f: any) => f.fonction?.libelle) || [])
    ];
    return parts.filter(Boolean).join(' ');
  }

  onStatusFilterChange() {
    this.applyAllFilters();
  }

  onDepartmentFilterChange() {
    this.applyAllFilters();
  }

  clearFilters() {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.selectedDepartment = '';
    this.dataSource.data = this.allEmployees;
  }

  getStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'En service': 'status-success',
      'En congé': 'status-warning',
      'En mission': 'status-info',
      'En retraite': 'status-secondary',
      'Suspendu': 'status-danger',
    };
    return statusMap[status] || 'status-default';
  }

  changeStatus(employee_id: any, newStatus: string) {
    const payload = { etat: newStatus };
    this.service.updateByURL('rh', 'employees/state', employee_id, payload).subscribe({
      next: (res: any) => {
        if (res.status === 1) this.toastr.success(res.message);
        this.listeEmployer();
      },
      error: (err) => console.log(err),
    });
  }

  // Export Panel
  toggleExportPanel() {
    this.showExportPanel = !this.showExportPanel;
  }

  toggleAllColumns(checked: boolean) {
    this.exportColumns.forEach(col => col.checked = checked);
  }

  getSelectedColumnsCount(): number {
    return this.exportColumns.filter(col => col.checked).length;
  }

  // Export to Excel
  exportToExcel() {
    const selectedCols = this.exportColumns.filter(col => col.checked);
    if (selectedCols.length === 0) {
      this.toastr.warning('Veuillez sélectionner au moins une colonne');
      return;
    }

    const data = this.dataSource.data;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    this.generateExcel(data, selectedCols);
  }

  // Print
  printList() {
    const selectedCols = this.exportColumns.filter(col => col.checked);
    if (selectedCols.length === 0) {
      this.toastr.warning('Veuillez sélectionner au moins une colonne');
      return;
    }

    const data = this.dataSource.data;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    this.generatePrintView(data, selectedCols);
  }

  generateExcel(data: any[], columns: any[]) {
    // Create CSV content
    const headers = columns.map(col => col.label).join(';');
    const rows = data.map(emp => {
      return columns.map(col => {
        const value = this.getColumnValue(emp, col.key);
        // Escape quotes and wrap in quotes if contains semicolon
        return `"${value.replace(/"/g, '""')}"`;
      }).join(';');
    }).join('\n');

    const csvContent = '\uFEFF' + headers + '\n' + rows; // BOM for Excel UTF-8
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().split('T')[0];

    link.href = url;
    link.download = `liste_employes_${today}.csv`;
    link.click();

    window.URL.revokeObjectURL(url);
    this.toastr.success('Export Excel généré avec succès');
    this.showExportPanel = false;
  }

  generatePrintView(data: any[], columns: any[]) {
    this.generatePDF(data, columns, true);
  }

  generatePDF(data: any[], columns: any[], printMode: boolean) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.toastr.error('Impossible d\'ouvrir la fenêtre d\'impression');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });

    const isLandscape = this.exportOrientation === 'landscape';
    const pageSize = isLandscape ? 'A4 landscape' : 'A4 portrait';

    const headers = columns.map(col => `<th>${col.label}</th>`).join('');
    const rows = data.map(emp => {
      const cells = columns.map(col => `<td>${this.getColumnValue(emp, col.key)}</td>`).join('');
      return `<tr>${cells}</tr>`;
    }).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Liste des Employés</title>
        <style>
          @page { size: ${pageSize}; margin: 15mm; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #333; }
          .header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #6366f1; }
          .header h1 { color: #1e293b; font-size: 24px; margin-bottom: 5px; }
          .header p { color: #64748b; font-size: 14px; }
          .guinea-line { height: 4px; background: linear-gradient(90deg, #ce1126 33.33%, #fcd116 33.33%, #fcd116 66.66%, #009460 66.66%); margin: 15px 0; border-radius: 2px; }
          .stats { display: flex; justify-content: center; gap: 30px; margin-bottom: 25px; }
          .stat-item { text-align: center; }
          .stat-value { font-size: 20px; font-weight: 700; color: #6366f1; }
          .stat-label { font-size: 11px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; font-size: ${isLandscape ? '11px' : '12px'}; }
          th { background: #6366f1; color: white; padding: 10px 8px; text-align: left; font-weight: 600; }
          td { padding: 8px; border-bottom: 1px solid #e2e8f0; }
          tr:nth-child(even) { background: #f8fafc; }
          .footer { margin-top: 30px; text-align: center; font-size: 11px; color: #94a3b8; padding-top: 15px; border-top: 1px solid #e2e8f0; }
          @media print {
            body { padding: 10px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Liste des Employés</h1>
          <p>Généré le ${today}</p>
        </div>
        <div class="guinea-line"></div>
        <div class="stats">
          <div class="stat-item">
            <div class="stat-value">${data.length}</div>
            <div class="stat-label">Total</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">${data.filter(e => e.etat === 'En service').length}</div>
            <div class="stat-label">En service</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">${data.filter(e => e.etat === 'En congé').length}</div>
            <div class="stat-label">En congé</div>
          </div>
        </div>
        <table>
          <thead><tr>${headers}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="footer">
          Document généré automatiquement - SGRH
        </div>
        <script>
          window.onload = function() {
            ${printMode ? 'window.print();' : ''}
            window.onafterprint = function() {
              window.close();
            };
            // Fallback: close after a delay if onafterprint is not supported
            window.addEventListener('focus', function() {
              setTimeout(function() {
                window.close();
              }, 500);
            });
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();

    if (!printMode) {
      this.toastr.success('Document généré avec succès');
    }
    this.showExportPanel = false;
  }

  getColumnValue(emp: any, key: string): string {
    switch (key) {
      case 'code_employee': return emp.code_employee || '-';
      case 'prenom': return emp.prenom || '-';
      case 'nom': return emp.nom || '-';
      case 'telephone': return emp.telephone || '-';
      case 'email': return emp.email || '-';
      case 'departement':
        return emp.departements?.[0]?.departement?.libelle || '-';
      case 'fonction':
        return emp.fonctions?.[0]?.fonction?.libelle || '-';
      case 'etat': return emp.etat || '-';
      case 'date_embauche': return emp.date_embauche || '-';
      case 'nationality': return emp.nationality || '-';
      case 'ville': return emp.ville || '-';
      default: return '-';
    }
  }

  openAddEmployeeDialog() {
    this.dialog.open(AddEmployerComponent, {
      width: 'auto',
      height: '90vh',
    }).afterClosed().subscribe(() => {
      this.listeEmployer();
    });
  }

  openEditEmployeeDialog(employee: any) {
    this.dialog.open(AddEmployerComponent, {
      width: 'auto',
      height: '90vh',
      data: { employee }
    }).afterClosed().subscribe((result) => {
      if (result) {
        this.listeEmployer();
      }
    });
  }

  ficheProfile(id: any) {
    this.router.navigate(['/sgrh/hr-employees', id]);
  }

  fichePoste(id: any) {
    this.dialog.open(FichePosteComponent, {
      width: '210mm',
      height: '90vh',
      data: { id },
    });
  }

  deleteFunction(id: number) {
    this.dialog.open(DefaultDeleteComponent, {
      disableClose: true,
      data: {
        title: 'Suppression demandée!',
        message: 'Voulez-vous vraiment supprimer cet élément ?',
        messageNo: 'Annuler',
        messageYes: 'Confirmer',
      },
    }).afterClosed().subscribe((confirm: boolean) => {
      if (confirm) {
        this.service.delete('rh', 'employees', id).subscribe({
          next: (response: any) => {
            this.toastr.success(response.message, 'Succès');
            this.listeEmployer();
          },
          error: () => {
            this.toastr.error('Erreur lors de la suppression', 'Erreur');
          },
        });
      }
    });
  }

  // Pointer tous les employés en mission
  pointerMissionnaires() {
    this.pointingMissionnaires = true;
    this.service.getall('rh', 'pointages/automatique').subscribe({
      next: (response: any) => {
        this.toastr.success(response.message || 'Tous les missionnaires ont été pointés avec succès');
        this.listeEmployer(); // Recharger la liste pour voir les nouveaux pointages
        this.pointingMissionnaires = false;
      },
      error: (err) => {
        console.error('Erreur pointage missionnaires', err);
        this.toastr.error(err.error?.message || 'Erreur lors du pointage des missionnaires');
        this.pointingMissionnaires = false;
      },
    });
  }

  // Vérifie si tous les missionnaires sont déjà pointés
  allMissionnairesPointed(): boolean {
    const missionnaires = this.allEmployees.filter(e => e.etat === 'En mission');
    if (missionnaires.length === 0) return true; // Pas de missionnaire = bouton désactivé
    return missionnaires.every(e => e.pointage?.heure_entree !== null && e.pointage?.heure_entree !== undefined);
  }

  // Envoyer un message pour demander la raison de l'absence
  sendAbsenceMessage(employee: Employee) {
    const today = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const title = 'Justification d\'absence';
    const content = `Bonjour ${employee.prenom} ${employee.nom}, nous avons constaté votre absence aujourd'hui (${today}). Pouvez-vous nous indiquer la raison de cette absence ? Cordialement, La Direction RH`;

    // Ouvrir le dialog d'envoi SMS
    this.dialog.open(SmsSendingDialogComponent, {
      width: '400px',
      disableClose: true,
      data: {
        employeeId: employee.id,
        employeeName: `${employee.prenom} ${employee.nom}`,
        employeePhone: employee.telephone,
        title: title,
        content: content
      }
    });
  }
}
