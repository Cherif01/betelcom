import { Component, AfterViewInit, ViewChild, OnInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { NewContratComponent } from '../../../_dialogs/new-contrat/new-contrat.component';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

interface ContratStats {
  total: number;
  actifs: number;
  expires: number;
  depasses: number;
  sansContrat: number;
  expirantBientot: number;
}

@Component({
  selector: 'app-contracts',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './contracts.component.html',
  styleUrls: ['./contracts.component.scss'],
})
export class ContractsComponent implements OnInit, AfterViewInit {
  displayedColumns: string[] = [
    'employe',
    'departement_fonction',
    'type',
    'lieu_affectation',
    'date_debut',
    'date_fin',
    'echeance',
    'actions',
  ];

  // Data sources pour les deux onglets
  dataSourceActifs = new MatTableDataSource<any>([]);
  dataSourceExpires = new MatTableDataSource<any>([]);
  dataSource = new MatTableDataSource<any>([]); // Pour compatibilité

  loading = false;
  activeTab = 0;

  // Statistiques
  stats: ContratStats = {
    total: 0,
    actifs: 0,
    expires: 0,
    depasses: 0,
    sansContrat: 0,
    expirantBientot: 0
  };

  @ViewChild('paginatorActifs') paginatorActifs!: MatPaginator;
  @ViewChild('paginatorExpires') paginatorExpires!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private api: PublicServiceService,
    private toastr: ToastrService,
    private dialog: MatDialog,
    private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.loadContracts();
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.dataSourceActifs.paginator = this.paginatorActifs;
      this.dataSourceExpires.paginator = this.paginatorExpires;
    });
  }

  loadContracts(): void {
    this.loading = true;
    this.api.getall('rh', 'employees').subscribe({
      next: (res) => {
        const data = Array.isArray(res) ? res : res?.data ?? [];

        // Filtrer seulement les employés avec contrat
        const employeesWithContract = data.filter((e: any) => e.latestContrat);

        // Contrats actifs: status_contrat === 1 ET jours > 0
        const actifs = employeesWithContract.filter((e: any) =>
          e.latestContrat?.status_contrat === 1 && e.latestContrat?.jours > 0
        );

        // Contrats expirés/dépassés: jours <= 0 OU status_contrat !== 1
        const expires = employeesWithContract.filter((e: any) =>
          e.latestContrat?.jours <= 0 || e.latestContrat?.status_contrat !== 1
        );

        this.dataSourceActifs.data = actifs;
        this.dataSourceExpires.data = expires;
        this.dataSource.data = data; // Pour les stats

        this.calculateStats();
        this.loading = false;
      },
      error: (err) => {
        this.toastr.warning(err.statusText, 'Erreur!');
        this.loading = false;
      },
    });
  }

  onTabChange(index: number): void {
    this.activeTab = index;
  }

  calculateStats(): void {
    const data = this.dataSource.data;
    this.stats.total = data.length;
    this.stats.sansContrat = data.filter((e: any) => !e.latestContrat).length;

    // Contrats actifs: status_contrat === 1 ET jours > 0
    this.stats.actifs = data.filter((e: any) =>
      e.latestContrat?.status_contrat === 1 && e.latestContrat?.jours > 0
    ).length;

    // Contrats expirés par le backend (status_contrat === 0)
    this.stats.expires = data.filter((e: any) => e.latestContrat?.status_contrat === 0).length;

    // Contrats dépassés: status_contrat === 1 MAIS jours <= 0 (échéance dépassée)
    this.stats.depasses = data.filter((e: any) =>
      e.latestContrat?.status_contrat === 1 && e.latestContrat?.jours <= 0
    ).length;

    // Expirant bientôt: actif mais jours entre 1 et 30
    this.stats.expirantBientot = data.filter((e: any) =>
      e.latestContrat?.status_contrat === 1 && e.latestContrat?.jours > 0 && e.latestContrat?.jours <= 30
    ).length;
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.dataSourceActifs.filter = filterValue;
    this.dataSourceExpires.filter = filterValue;
  }

  openAddContractDialog(employee?: any): void {
    const dialogRef = this.dialog.open(NewContratComponent, {
      width: '950px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '90vh',
      panelClass: 'modern-dialog',
      data: { employee }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.loadContracts();
      }
    });
  }

  // Ouvrir le dialog pour modifier un contrat existant
  editContract(employee: any): void {
    if (!employee.latestContrat) {
      this.toastr.warning('Aucun contrat à modifier');
      return;
    }

    const dialogRef = this.dialog.open(NewContratComponent, {
      width: '950px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '90vh',
      panelClass: 'modern-dialog',
      data: {
        employee,
        editMode: true,
        contrat: employee.latestContrat
      }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.loadContracts();
      }
    });
  }

  // Ouvrir le dialog avec un employé pré-sélectionné
  openContractForEmployee(employee: any): void {
    if (!employee.latestContrat || employee.latestContrat.status_contrat === 0) {
      this.openAddContractDialog(employee);
    }
  }

  getStatutLabel(element: any): string {
    if (!element.latestContrat) return 'Sans contrat';
    // Si status_contrat === 1 mais jours <= 0, c'est dépassé
    if (element.latestContrat.status_contrat === 1 && element.latestContrat.jours <= 0) {
      return 'Dépassé';
    }
    return element.latestContrat.status_contrat === 1 ? 'Actif' : 'Expiré';
  }

  getStatutClass(element: any): string {
    if (!element.latestContrat) return 'badge-sans';
    // Si status_contrat === 1 mais jours <= 0, c'est dépassé
    if (element.latestContrat.status_contrat === 1 && element.latestContrat.jours <= 0) {
      return 'badge-depasse';
    }
    return element.latestContrat.status_contrat === 1 ? 'badge-actif' : 'badge-expire';
  }

  // Vérifie si le contrat est dépassé (échéance dépassée)
  isContratDepasse(element: any): boolean {
    return element.latestContrat?.status_contrat === 1 && element.latestContrat?.jours <= 0;
  }

  // Vérifie si le contrat est vraiment actif (non dépassé)
  isContratActif(element: any): boolean {
    return element.latestContrat?.status_contrat === 1 && element.latestContrat?.jours > 0;
  }

  // Export Excel
  exportToExcel(): void {
    const data = this.dataSource.filteredData.filter((e: any) => e.latestContrat);
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    const exportData = data.map((e: any) => ({
      code_employee: e.code_employee,
      prenom: e.prenom,
      nom: e.nom,
      type_contrat: e.latestContrat?.libelle,
      lieu_affectation: e.latestContrat?.lieu_affectation,
      date_debut: e.latestContrat?.date_debut,
      date_fin: e.latestContrat?.date_fin,
      salaire_base: e.latestContrat?.salaire_base,
      statut: e.latestContrat?.status_contrat === 1 ? 'Actif' : 'Expiré'
    }));

    this.exportService.exportToExcel({
      filename: 'liste_contrats',
      title: 'Liste des Contrats',
      columns: [
        { header: 'Code', key: 'code_employee', width: 15 },
        { header: 'Prénom', key: 'prenom', width: 15 },
        { header: 'Nom', key: 'nom', width: 15 },
        { header: 'Type', key: 'type_contrat', width: 20 },
        { header: 'Lieu', key: 'lieu_affectation', width: 20 },
        { header: 'Date Début', key: 'date_debut', width: 15 },
        { header: 'Date Fin', key: 'date_fin', width: 15 },
        { header: 'Salaire', key: 'salaire_base', width: 15 },
        { header: 'Statut', key: 'statut', width: 10 }
      ],
      data: exportData
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  // Imprimer avec PrintJS
  printList(): void {
    const data = this.dataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const rows = data.map((e: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${e.code_employee || 'N/A'}</td>
        <td>${e.prenom || ''} ${e.nom || ''}</td>
        <td>${e.latestContrat?.libelle || 'Aucun'}</td>
        <td>${e.latestContrat?.date_debut || '-'}</td>
        <td>${e.latestContrat?.date_fin || '-'}</td>
        <td>${e.latestContrat?.salaire_base?.toLocaleString() || '-'} GNF</td>
        <td><span class="badge ${this.getStatutClass(e)}">${this.getStatutLabel(e)}</span></td>
      </tr>
    `).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>LISTE DES CONTRATS</h2>
          <p>Date d'impression: ${today} | Total: ${data.length} employé(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total: <strong>${this.stats.total}</strong></span>
          <span class="stat">Actifs: <strong>${this.stats.actifs}</strong></span>
          <span class="stat">Expirés: <strong>${this.stats.expires}</strong></span>
          <span class="stat">Sans contrat: <strong>${this.stats.sansContrat}</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Code</th>
              <th>Employé</th>
              <th>Type</th>
              <th>Début</th>
              <th>Fin</th>
              <th>Salaire</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="print-footer">
          <p>Document généré le ${today} - SGRH</p>
        </div>
      </div>
    `;

    printJS({
      printable: htmlContent,
      type: 'raw-html',
      documentTitle: 'Liste_Contrats',
      style: this.getPrintStyles()
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #ff5722; padding-bottom: 10px; }
      .print-header h2 { color: #ff5722; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; }
      .stat { font-size: 11px; }
      .stat strong { color: #ff5722; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
      th { background-color: #ff5722; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 9px; }
      .badge-actif { background: #4caf50; color: white; }
      .badge-expire { background: #f44336; color: white; }
      .badge-sans { background: #9e9e9e; color: white; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }

  // Imprimer la fiche de contrat d'un employé
  printContractFiche(employee: any): void {
    if (!employee.latestContrat) {
      this.toastr.warning('Aucun contrat actif pour cet employé');
      return;
    }

    const contract = employee.latestContrat;
    const today = new Date().toLocaleDateString('fr-FR');
    const dateDebut = contract.date_debut ? new Date(contract.date_debut).toLocaleDateString('fr-FR') : '-';
    const dateFin = contract.date_fin ? new Date(contract.date_fin).toLocaleDateString('fr-FR') : 'Indéterminée';

    const htmlContent = `
      <div class="fiche-contrat">
        <!-- En-tête -->
        <div class="fiche-header">
          <div class="company-logo">
            <div class="logo-placeholder">SGRH</div>
          </div>
          <div class="fiche-title">
            <h1>FICHE DE CONTRAT DE TRAVAIL</h1>
            <p class="ref-number">Réf: CTR-${contract.id || '000'}</p>
          </div>
          <div class="print-date">
            <p>Édité le: ${today}</p>
          </div>
        </div>

        <!-- Informations Employé -->
        <div class="section">
          <h2 class="section-title">
            <span class="icon">👤</span>
            INFORMATIONS DE L'EMPLOYÉ
          </h2>
          <div class="info-grid">
            <div class="info-row">
              <span class="label">Code employé</span>
              <span class="value">${employee.code_employee || '-'}</span>
            </div>
            <div class="info-row">
              <span class="label">Nom complet</span>
              <span class="value">${employee.prenom || ''} ${employee.nom || ''}</span>
            </div>
            <div class="info-row">
              <span class="label">Email</span>
              <span class="value">${employee.email || '-'}</span>
            </div>
            <div class="info-row">
              <span class="label">Téléphone</span>
              <span class="value">${employee.telephone || '-'}</span>
            </div>
            <div class="info-row">
              <span class="label">Direction</span>
              <span class="value">${employee.direction?.libelle || '-'}</span>
            </div>
            <div class="info-row">
              <span class="label">Fonction</span>
              <span class="value">${employee.fonction?.libelle || '-'}</span>
            </div>
          </div>
        </div>

        <!-- Détails du Contrat -->
        <div class="section">
          <h2 class="section-title">
            <span class="icon">📄</span>
            DÉTAILS DU CONTRAT
          </h2>
          <div class="info-grid">
            <div class="info-row highlight">
              <span class="label">Type de contrat</span>
              <span class="value badge-type">${contract.libelle || '-'}</span>
            </div>
            <div class="info-row">
              <span class="label">Lieu d'affectation</span>
              <span class="value">${contract.lieu_affectation || '-'}</span>
            </div>
            <div class="info-row">
              <span class="label">Date de début</span>
              <span class="value">${dateDebut}</span>
            </div>
            <div class="info-row">
              <span class="label">Date de fin</span>
              <span class="value">${dateFin}</span>
            </div>
            <div class="info-row">
              <span class="label">Durée restante</span>
              <span class="value">${contract.status_contrat === 1 ? contract.jours + ' jours' : 'Expiré'}</span>
            </div>
            <div class="info-row highlight">
              <span class="label">Salaire de base</span>
              <span class="value salaire">${contract.salaire_base?.toLocaleString() || '0'} GNF</span>
            </div>
          </div>
        </div>

        <!-- Statut -->
        <div class="section status-section">
          <div class="status-box ${contract.status_contrat === 1 ? 'status-active' : 'status-expired'}">
            <span class="status-icon">${contract.status_contrat === 1 ? '✓' : '✗'}</span>
            <span class="status-text">${contract.status_contrat === 1 ? 'CONTRAT ACTIF' : 'CONTRAT EXPIRÉ'}</span>
          </div>
        </div>

        <!-- Signatures -->
        <div class="section signatures">
          <div class="signature-block">
            <p class="signature-title">L'Employeur</p>
            <div class="signature-line"></div>
            <p class="signature-name">Direction des Ressources Humaines</p>
          </div>
          <div class="signature-block">
            <p class="signature-title">L'Employé</p>
            <div class="signature-line"></div>
            <p class="signature-name">${employee.prenom || ''} ${employee.nom || ''}</p>
          </div>
        </div>

        <!-- Pied de page -->
        <div class="fiche-footer">
          <p>Document généré automatiquement par le système SGRH le ${today}</p>
          <p class="confidential">DOCUMENT CONFIDENTIEL - Usage interne uniquement</p>
        </div>
      </div>
    `;

    printJS({
      printable: htmlContent,
      type: 'raw-html',
      documentTitle: `Contrat_${employee.code_employee}_${employee.nom}`,
      style: this.getContractFicheStyles()
    });
  }

  getContractFicheStyles(): string {
    return `
      @page {
        size: A4;
        margin: 15mm;
      }

      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }

      body {
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 12px;
        color: #333;
        line-height: 1.5;
      }

      .fiche-contrat {
        max-width: 800px;
        margin: 0 auto;
        padding: 30px;
        background: white;
      }

      /* En-tête */
      .fiche-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 20px;
        border-bottom: 3px solid #3b82f6;
        margin-bottom: 30px;
      }

      .logo-placeholder {
        width: 80px;
        height: 80px;
        background: linear-gradient(135deg, #3b82f6, #2563eb);
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 18px;
      }

      .fiche-title {
        text-align: center;
        flex: 1;
      }

      .fiche-title h1 {
        font-size: 22px;
        color: #1e293b;
        margin-bottom: 5px;
        letter-spacing: 1px;
      }

      .ref-number {
        font-size: 12px;
        color: #64748b;
        background: #f1f5f9;
        padding: 4px 12px;
        border-radius: 20px;
        display: inline-block;
      }

      .print-date {
        text-align: right;
        font-size: 11px;
        color: #64748b;
      }

      /* Sections */
      .section {
        margin-bottom: 25px;
        background: #f8fafc;
        border-radius: 12px;
        padding: 20px;
        border: 1px solid #e2e8f0;
      }

      .section-title {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 14px;
        font-weight: 600;
        color: #3b82f6;
        margin-bottom: 15px;
        padding-bottom: 10px;
        border-bottom: 2px solid #e2e8f0;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .icon {
        font-size: 18px;
      }

      /* Info Grid */
      .info-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }

      .info-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 15px;
        background: white;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
      }

      .info-row.highlight {
        background: #eff6ff;
        border-color: #bfdbfe;
      }

      .label {
        font-size: 11px;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.3px;
      }

      .value {
        font-size: 13px;
        font-weight: 600;
        color: #1e293b;
        text-align: right;
      }

      .badge-type {
        background: #3b82f6;
        color: white;
        padding: 4px 12px;
        border-radius: 20px;
        font-size: 11px;
      }

      .salaire {
        color: #059669;
        font-size: 14px;
      }

      /* Statut */
      .status-section {
        background: transparent;
        border: none;
        padding: 0;
        text-align: center;
      }

      .status-box {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 15px 40px;
        border-radius: 50px;
        font-size: 16px;
        font-weight: 700;
        letter-spacing: 1px;
      }

      .status-active {
        background: linear-gradient(135deg, #22c55e, #16a34a);
        color: white;
      }

      .status-expired {
        background: linear-gradient(135deg, #ef4444, #dc2626);
        color: white;
      }

      .status-icon {
        font-size: 20px;
      }

      /* Signatures */
      .signatures {
        display: flex;
        justify-content: space-between;
        gap: 40px;
        background: transparent;
        border: none;
        padding: 30px 0;
        margin-top: 40px;
      }

      .signature-block {
        flex: 1;
        text-align: center;
      }

      .signature-title {
        font-size: 12px;
        font-weight: 600;
        color: #64748b;
        margin-bottom: 50px;
        text-transform: uppercase;
      }

      .signature-line {
        border-bottom: 2px solid #cbd5e1;
        margin-bottom: 10px;
      }

      .signature-name {
        font-size: 12px;
        color: #1e293b;
        font-weight: 500;
      }

      /* Footer */
      .fiche-footer {
        margin-top: 40px;
        padding-top: 20px;
        border-top: 1px solid #e2e8f0;
        text-align: center;
        font-size: 10px;
        color: #94a3b8;
      }

      .confidential {
        margin-top: 5px;
        font-weight: 600;
        color: #ef4444;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
    `;
  }
}
