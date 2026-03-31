import { AfterViewInit, Component, ViewChild, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { ViewBulletinComponent } from '../../../_dialogs/view-bulletin/view-bulletin.component';
import { PaiementFormComponent } from '../../../_dialogs/paiement-form/paiement-form.component';
import { InitBulletinComponent } from '../../../_dialogs/init-bulletin/init-bulletin.component';
import { SalaryPaymentDialogComponent } from '../../../_dialogs/salary-payment-dialog/salary-payment-dialog.component';
import { ConfirmActionDialogComponent } from '../../../../portail/_modal/confirm-action-dialog/confirm-action-dialog.component';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

export interface Paie {
  id: number;
  photo: string;
  employe: string;
  prenom: string;
  nom: string;
  matricule: string;
  email?: string;
  telephone?: string;
  montantNet: number;
  montantPaye: number;
  montantReste: number;
  departement?: string;
  departementLibelle?: string;
  fonction?: string;
  dateEmbauche?: string;
  primesCount: number;
  primes?: any[];
  contrat?: any;
  paidSalaries?: any[];
  employee?: any; // Données brutes de l'employé
}

interface Bulletin {
  id: number;
  month: string;
  year: number;
  libelle: string;
  description?: string;
  status_bulletin: boolean; // true = en cours, false = terminé
  bulletin_salaires?: BulletinSalaire[];
  created_at?: string;
  total_employees?: number;
  total_net?: number;
  total_paye?: number;
  total_reste?: number;
}

interface BulletinSalaire {
  id: number;
  employee: {
    id: number;
    code_employee: string;
    nom: string;
    prenom: string;
    photo?: string;
    telephone?: string;
    email?: string;
    adresse?: string;
    date_embauche?: string;
    status_employee?: number;
    departement?: {
      id: number;
      reference: string;
      libelle: string;
    };
    fonction?: {
      id: number;
      libelle: string;
    };
  };
  contrat?: {
    id: number;
    salaire_base: string;
    lieu_affectation?: string;
  };
  salaire_net: number;
  salaire_payer: number;
  salaire_restant: number;
  status_slip: number;
  primes?: any[];
  paidSalaries?: any[];
  created_at?: string;
  updated_at?: string;
}

interface PayslipStats {
  totalEmployes: number;
  totalNet: number;
  totalPaye: number;
  totalReste: number;
  employesPayes: number;
  partiels: number;
  nonPayes: number;
}

@Component({
  selector: 'app-payslips',
  imports: [SHARED_IMPORTS],
  templateUrl: './payslips.component.html',
  styleUrl: './payslips.component.scss',
})
export class PayslipsComponent implements AfterViewInit, OnInit {
  // Vue actuelle: 'bulletins' ou 'employees'
  currentView: 'bulletins' | 'employees' = 'bulletins';

  // Colonnes pour le tableau des bulletins
  bulletinColumns: string[] = ['periode', 'libelle', 'status', 'stats', 'actions'];
  bulletinsDataSource = new MatTableDataSource<Bulletin>([]);

  // Colonnes pour le tableau des employés
  employeeColumns: string[] = ['employe', 'matricule', 'montantNet', 'montantPaye', 'reste', 'statut', 'actions'];
  employeesDataSource = new MatTableDataSource<Paie>([]);

  loading = false;
  loadingEmployees = false;

  // Bulletin sélectionné
  selectedBulletin: Bulletin | null = null;

  // Stats pour les employés
  stats: PayslipStats = {
    totalEmployes: 0,
    totalNet: 0,
    totalPaye: 0,
    totalReste: 0,
    employesPayes: 0,
    partiels: 0,
    nonPayes: 0
  };

  @ViewChild('bulletinPaginator') bulletinPaginator!: MatPaginator;
  @ViewChild('employeePaginator') employeePaginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.loadBulletins();
  }

  ngAfterViewInit() {
    this.bulletinsDataSource.paginator = this.bulletinPaginator;
    this.employeesDataSource.paginator = this.employeePaginator;
    this.employeesDataSource.sort = this.sort;
  }

  // ==================== BULLETINS ====================

  loadBulletins(): void {
    this.loading = true;
    this.service.getall('rh', 'init-bulletins').subscribe({
      next: (res: any) => {
        const bulletins = Array.isArray(res) ? res : res?.data ?? [];

        // Utiliser les valeurs directement depuis l'API (salaire_net, salaire_payer, salaire_restant)
        const bulletinsWithStats = bulletins.map((bulletin: Bulletin) => {
          const salaires = bulletin.bulletin_salaires || [];
          return {
            ...bulletin,
            total_employees: salaires.length,
            total_net: salaires.reduce((sum: number, s: BulletinSalaire) => sum + Number(s.salaire_net || 0), 0),
            total_paye: salaires.reduce((sum: number, s: BulletinSalaire) => sum + Number(s.salaire_payer || 0), 0),
            total_reste: salaires.reduce((sum: number, s: BulletinSalaire) => sum + Number(s.salaire_restant || 0), 0)
          };
        });

        this.bulletinsDataSource.data = bulletinsWithStats;
        this.loading = false;
      },
      error: () => {
        this.bulletinsDataSource.data = [];
        this.loading = false;
        this.toastr.error('Erreur lors du chargement des bulletins');
      }
    });
  }

  applyBulletinFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.bulletinsDataSource.filter = filterValue.trim().toLowerCase();
  }

  getStatusLabel(status: boolean | number): string {
    return status ? 'En cours' : 'Terminé';
  }

  getStatusClass(status: boolean | number): string {
    return status ? 'badge-open' : 'badge-closed';
  }

  // Sélectionner un bulletin et charger ses employés
  selectBulletin(bulletin: Bulletin): void {
    this.selectedBulletin = bulletin;
    this.loadBulletinEmployees(bulletin.id);
  }

  loadBulletinEmployees(bulletinId: number): void {
    this.loadingEmployees = true;
    this.currentView = 'employees';

    this.service.getOne('rh', `init-bulletins/${bulletinId}`).subscribe({
      next: (res: any) => {
        // Les données sont dans res.data ou res directement
        const bulletinData = res?.data || res;
        // Les employés sont dans bulletin_salaires
        const bulletinSalaires = bulletinData?.bulletin_salaires || [];

        const mapped: Paie[] = bulletinSalaires.map((bs: BulletinSalaire) => ({
          id: bs.id,
          photo: bs.employee?.photo || '',
          employe: `${bs.employee?.prenom || ''} ${bs.employee?.nom || ''}`.trim(),
          prenom: bs.employee?.prenom || '',
          nom: bs.employee?.nom || '',
          matricule: bs.employee?.code_employee || '',
          email: bs.employee?.email || '',
          telephone: bs.employee?.telephone || '',
          montantNet: Number(bs.salaire_net || 0),
          montantPaye: Number(bs.salaire_payer || 0),
          montantReste: Number(bs.salaire_restant || 0),
          departement: bs.contrat?.lieu_affectation || bs.employee?.departement?.reference || 'N/A',
          departementLibelle: bs.employee?.departement?.libelle || '',
          fonction: bs.employee?.fonction?.libelle || '',
          dateEmbauche: bs.employee?.date_embauche || '',
          primesCount: bs.primes?.length || 0,
          primes: bs.primes || [],
          contrat: bs.contrat,
          paidSalaries: bs.paidSalaries || [],
          employee: bs.employee // Conserver les données brutes
        }));

        this.employeesDataSource.data = mapped;
        this.calculateStats();
        this.loadingEmployees = false;
      },
      error: () => {
        this.employeesDataSource.data = [];
        this.loadingEmployees = false;
        this.toastr.error('Erreur lors du chargement des employés');
      }
    });
  }

  // Retour à la liste des bulletins
  backToBulletins(): void {
    this.currentView = 'bulletins';
    this.selectedBulletin = null;
    this.employeesDataSource.data = [];
    this.resetStats();
  }

  // ==================== EMPLOYEES ====================

  applyEmployeeFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.employeesDataSource.filter = filterValue.trim().toLowerCase();
  }

  calculateStats(): void {
    const data = this.employeesDataSource.data;
    this.stats.totalEmployes = data.length;
    this.stats.totalNet = data.reduce((sum, e) => sum + e.montantNet, 0);
    this.stats.totalPaye = data.reduce((sum, e) => sum + e.montantPaye, 0);
    this.stats.totalReste = data.reduce((sum, e) => sum + e.montantReste, 0);
    this.stats.employesPayes = data.filter(e => e.montantReste <= 0).length;
    this.stats.partiels = data.filter(e => e.montantPaye > 0 && e.montantReste > 0).length;
    this.stats.nonPayes = data.filter(e => e.montantPaye === 0).length;
  }

  resetStats(): void {
    this.stats = {
      totalEmployes: 0,
      totalNet: 0,
      totalPaye: 0,
      totalReste: 0,
      employesPayes: 0,
      partiels: 0,
      nonPayes: 0
    };
  }

  getReste(element: Paie): number {
    return element.montantReste;
  }

  getStatutLabel(element: Paie): string {
    if (element.montantReste <= 0) return 'Payé';
    if (element.montantPaye > 0) return 'Partiel';
    return 'Non payé';
  }

  getStatutClass(element: Paie): string {
    if (element.montantReste <= 0) return 'badge-paye';
    if (element.montantPaye > 0) return 'badge-partiel';
    return 'badge-nonpaye';
  }

  getInitials(name: string): string {
    if (!name) return '?';
    const parts = name.trim().split(' ').filter(p => p.length > 0);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  }

  getAvatarColor(name: string): string {
    const colors = [
      '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981',
      '#6366f1', '#14b8a6', '#f97316', '#06b6d4', '#84cc16'
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }

  // ==================== ACTIONS ====================

  nouveauBulletin(): void {
    const dialogRef = this.dialog.open(InitBulletinComponent, {
      width: '550px',
      maxWidth: '95vw',
      panelClass: 'init-bulletin-dialog-container',
      data: {}
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.toastr.success('Bulletin initialisé avec succès');
        this.loadBulletins();
      }
    });
  }

  // Ouvrir le dialog d'édition du bulletin pour un employé
  openPaiementDialog(employe: Paie): void {
    if (!this.selectedBulletin) return;

    const dialogRef = this.dialog.open(PaiementFormComponent, {
      width: '1400px',
      maxWidth: '98vw',
      height: '95vh',
      maxHeight: '95vh',
      panelClass: 'paiement-dialog-container',
      data: {
        id: employe.id,
        pay_slip_id: employe.id,
        bulletin_id: this.selectedBulletin.id,
        // Infos employé
        prenom: employe.prenom,
        nom: employe.nom,
        matricule: employe.matricule,
        code_employee: employe.matricule,
        photo: employe.photo,
        email: employe.email,
        telephone: employe.telephone,
        // Département et fonction
        departement: employe.departement,
        departementLibelle: employe.departementLibelle,
        fonction: employe.fonction,
        dateEmbauche: employe.dateEmbauche,
        // Montants
        montantNet: employe.montantNet,
        montantPaye: employe.montantPaye,
        salaire_payer: employe.montantPaye,
        paye: employe.montantPaye,
        reste: employe.montantReste,
        salaire_restant: employe.montantReste,
        // Contrat et primes
        contrat: employe.contrat,
        salaire_base: employe.contrat?.salaire_base,
        primes: employe.primes,
        paidSalaries: employe.paidSalaries,
        // Période
        periode: `${this.selectedBulletin.month} ${this.selectedBulletin.year}`
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && this.selectedBulletin) {
        this.loadBulletinEmployees(this.selectedBulletin.id);
      }
    });
  }

  // Ouvrir le dialog de paiement simple (SalaryPaymentDialogComponent)
  openPaymentDialog(employe: Paie): void {
    if (!this.selectedBulletin) return;

    const dialogRef = this.dialog.open(SalaryPaymentDialogComponent, {
      width: '500px',
      maxWidth: '95vw',
      panelClass: 'salary-payment-dialog-container',
      data: {
        pay_slip_id: employe.id,
        id: employe.id,
        employe: employe.employe,
        prenom: employe.employe.split(' ')[0] || '',
        nom: employe.employe.split(' ').slice(1).join(' ') || '',
        matricule: employe.matricule,
        montantNet: employe.montantNet,
        salaire_net: employe.montantNet,
        montantPaye: employe.montantPaye,
        salaire_payer: employe.montantPaye,
        montantReste: employe.montantReste,
        salaire_restant: employe.montantReste
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && this.selectedBulletin) {
        this.loadBulletinEmployees(this.selectedBulletin.id);
      }
    });
  }

  // Refaire le bulletin (supprimer les primes et paiements)
  refaireBulletin(employe: Paie): void {
    if (!this.selectedBulletin) return;

    // Construire un message détaillé sur les risques
    const hasPaiements = employe.montantPaye > 0;
    const montantPayeFormatted = employe.montantPaye.toLocaleString('fr-FR');

    let warningMessage = `
      <div class="confirm-content">
        <p class="intro-text">Vous êtes sur le point de <strong>réinitialiser complètement</strong> le bulletin de <strong>${employe.employe}</strong>.</p>

        <div class="danger-box">
          <p class="danger-title">⚠️ Cette action va supprimer :</p>
          <ul class="danger-list">
            <li>Toutes les primes construites (${employe.primesCount} prime${employe.primesCount > 1 ? 's' : ''})</li>
            ${hasPaiements ? `<li>Tous les paiements effectués (<strong>${montantPayeFormatted} GNF</strong>)</li>` : ''}
            <li>L'historique des transactions</li>
          </ul>
        </div>

        <p class="note-text"><strong>Note :</strong> Cette opération est <strong>irréversible</strong>. Vous devrez reconstruire entièrement le bulletin après cette action.</p>
      </div>
    `;

    const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
      width: '500px',
      data: {
        title: 'Réinitialiser le bulletin',
        message: warningMessage,
        confirmText: 'Oui, réinitialiser',
        cancelText: 'Annuler',
        icon: 'warning',
        color: 'danger',
        isHtml: true
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // Appeler l'API pour supprimer les primes et paiements
        this.service.delete('rh', 'pay-slips/delete-primes', employe.id).subscribe({
          next: () => {
            this.toastr.success(`Bulletin de ${employe.employe} réinitialisé avec succès`);
            // Recharger les employés
            if (this.selectedBulletin) {
              this.loadBulletinEmployees(this.selectedBulletin.id);
            }
          },
          error: (err) => {
            this.toastr.error(err.error?.message || 'Erreur lors de la réinitialisation du bulletin');
          }
        });
      }
    });
  }

  // Voir le bulletin d'un employé (ancien composant)
  viewEmployeeBulletin(employe: Paie): void {
    this.dialog.open(ViewBulletinComponent, {
      width: '800px',
      height: '95vh',
      data: {
        id: employe.id,
        bulletin_id: this.selectedBulletin?.id
      },
    });
  }

  // Voir le bulletin en mode aperçu (lecture seule pour impression)
  // Voir le bulletin en mode aperçu (lecture seule pour impression)
  viewBulletinPreview(employe: Paie): void {
    if (!this.selectedBulletin) return;

    this.dialog.open(PaiementFormComponent, {
      width: '1400px',
      maxWidth: '98vw',
      height: '95vh',
      maxHeight: '95vh',
      panelClass: 'paiement-dialog-container',
      data: {
        id: employe.id,
        pay_slip_id: employe.id,
        bulletin_id: this.selectedBulletin.id,
        // Infos employé
        prenom: employe.prenom,
        nom: employe.nom,
        matricule: employe.matricule,
        code_employee: employe.matricule,
        photo: employe.photo,
        email: employe.email,
        telephone: employe.telephone,
        // Département et fonction
        departement: employe.departement,
        departementLibelle: employe.departementLibelle,
        fonction: employe.fonction,
        dateEmbauche: employe.dateEmbauche,
        // Montants
        montantNet: employe.montantNet,
        montantPaye: employe.montantPaye,
        salaire_payer: employe.montantPaye,
        paye: employe.montantPaye,
        reste: employe.montantReste,
        salaire_restant: employe.montantReste,
        salaire_net: employe.montantNet,
        // Contrat et primes
        contrat: employe.contrat,
        salaire_base: employe.contrat?.salaire_base,
        primes: employe.primes,
        paidSalaries: employe.paidSalaries,
        // Période
        periode: `${this.selectedBulletin.month} ${this.selectedBulletin.year}`,
        // Mode lecture seule - aperçu uniquement
        readOnly: true
      },
    });
  }

  // Clôturer un bulletin (passer status_bulletin à false)
  cloturerBulletin(bulletin: Bulletin, event: Event): void {
    event.stopPropagation();

    if (!bulletin.status_bulletin) {
      this.toastr.info('Ce bulletin est déjà clôturé');
      return;
    }

    const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
      width: '420px',
      data: {
        title: 'Clôturer le bulletin',
        message: `Êtes-vous sûr de vouloir clôturer le bulletin "${bulletin.libelle}" ? Cette action fermera la période de paie.`,
        confirmText: 'Clôturer',
        cancelText: 'Annuler',
        icon: 'lock',
        color: 'warning'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.updateBulletinStatus(bulletin, false);
      }
    });
  }

  // Ouvrir un bulletin (passer status_bulletin à true)
  ouvrirBulletin(bulletin: Bulletin, event: Event): void {
    event.stopPropagation();

    if (bulletin.status_bulletin) {
      this.toastr.info('Ce bulletin est déjà en cours');
      return;
    }

    // Vérifier si un autre bulletin est déjà ouvert
    const bulletinEnCours = this.bulletinsDataSource.data.find(b => b.status_bulletin && b.id !== bulletin.id);

    if (bulletinEnCours) {
      // Afficher un dialog informatif
      const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
        width: '450px',
        data: {
          title: 'Bulletin en cours',
          message: `Un bulletin est déjà en cours : "${bulletinEnCours.libelle}" (${bulletinEnCours.month} ${bulletinEnCours.year}). Voulez-vous le fermer et ouvrir ce bulletin à la place ?`,
          confirmText: 'Oui, remplacer',
          cancelText: 'Non, annuler',
          icon: 'warning',
          color: 'warning'
        }
      });

      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          // Fermer l'ancien bulletin d'abord
          this.updateBulletinStatus(bulletinEnCours, false, () => {
            // Puis ouvrir le nouveau
            this.updateBulletinStatus(bulletin, true);
          });
        }
      });
    } else {
      // Pas de bulletin en cours, demander confirmation
      const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
        width: '420px',
        data: {
          title: 'Ouvrir le bulletin',
          message: `Voulez-vous ouvrir le bulletin "${bulletin.libelle}" ? Cela permettra d'effectuer des paiements sur cette période.`,
          confirmText: 'Ouvrir',
          cancelText: 'Annuler',
          icon: 'lock_open',
          color: 'primary'
        }
      });

      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          this.updateBulletinStatus(bulletin, true);
        }
      });
    }
  }

  // Mettre à jour le status du bulletin via API
  // Endpoint: GET rh/init-bulletins/status/{id} (toggle automatique)
  private updateBulletinStatus(bulletin: Bulletin, newStatus: boolean, callback?: () => void): void {
    this.service.getOne('rh', `init-bulletins/status/${bulletin.id}`).subscribe({
      next: () => {
        // Mettre à jour localement
        bulletin.status_bulletin = newStatus;
        this.toastr.success(newStatus ? 'Bulletin ouvert avec succès' : 'Bulletin clôturé avec succès');

        // Recharger les bulletins pour avoir l'état à jour
        this.loadBulletins();

        if (callback) {
          callback();
        }
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de la mise à jour du bulletin');
      }
    });
  }

  // Vérifier si un bulletin est en cours
  hasBulletinEnCours(): boolean {
    return this.bulletinsDataSource.data.some(b => b.status_bulletin);
  }

  // Obtenir le bulletin en cours
  getBulletinEnCours(): Bulletin | null {
    return this.bulletinsDataSource.data.find(b => b.status_bulletin) || null;
  }

  // Statistiques pour l'en-tête des bulletins
  getBulletinsOuverts(): number {
    return this.bulletinsDataSource.data.filter(b => b.status_bulletin).length;
  }

  getBulletinsFermes(): number {
    return this.bulletinsDataSource.data.filter(b => !b.status_bulletin).length;
  }

  getTotalMontantBulletins(): number {
    return this.bulletinsDataSource.data.reduce((sum, b) => sum + (b.total_net || 0), 0);
  }

  // ==================== EXPORT & PRINT ====================

  exportToExcel(): void {
    const data = this.employeesDataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    const exportData = data.map((e: Paie) => ({
      matricule: e.matricule,
      employe: e.employe,
      montantNet: e.montantNet,
      montantPaye: e.montantPaye,
      reste: this.getReste(e),
      statut: this.getStatutLabel(e)
    }));

    const periodLabel = this.selectedBulletin ? `${this.selectedBulletin.month} ${this.selectedBulletin.year}` : '';

    this.exportService.exportToExcel({
      filename: `paie_${periodLabel.replace(' ', '_')}`,
      title: `Paie - ${periodLabel}`,
      columns: [
        { header: 'Matricule', key: 'matricule', width: 15 },
        { header: 'Employé', key: 'employe', width: 25 },
        { header: 'Montant Net', key: 'montantNet', width: 15 },
        { header: 'Montant Payé', key: 'montantPaye', width: 15 },
        { header: 'Reste', key: 'reste', width: 15 },
        { header: 'Statut', key: 'statut', width: 12 }
      ],
      data: exportData
    });

    this.toastr.success('Export Excel effectué avec succès');
  }

  printList(): void {
    const data = this.employeesDataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à imprimer');
      return;
    }

    const today = new Date().toLocaleDateString('fr-FR');
    const periodLabel = this.selectedBulletin ? `${this.selectedBulletin.month} ${this.selectedBulletin.year}` : '';

    const rows = data.map((e: Paie, index: number) => {
      const reste = this.getReste(e);
      const statutClass = this.getStatutClass(e);
      return `
        <tr>
          <td>${index + 1}</td>
          <td>${e.matricule}</td>
          <td>${e.employe}</td>
          <td class="text-right">${e.montantNet.toLocaleString()} GNF</td>
          <td class="text-right">${e.montantPaye.toLocaleString()} GNF</td>
          <td class="text-right ${reste > 0 ? 'text-danger' : ''}">${reste.toLocaleString()} GNF</td>
          <td><span class="badge ${statutClass}">${this.getStatutLabel(e)}</span></td>
        </tr>
      `;
    }).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>BULLETIN DE PAIE</h2>
          <p>Période: ${periodLabel} | Date d'impression: ${today}</p>
        </div>
        <div class="stats-row">
          <span class="stat">Total Employés: <strong>${this.stats.totalEmployes}</strong></span>
          <span class="stat">Montant Net: <strong>${this.stats.totalNet.toLocaleString()} GNF</strong></span>
          <span class="stat">Total Payé: <strong>${this.stats.totalPaye.toLocaleString()} GNF</strong></span>
          <span class="stat">Reste: <strong class="text-danger">${this.stats.totalReste.toLocaleString()} GNF</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Matricule</th>
              <th>Employé</th>
              <th class="text-right">Montant Net</th>
              <th class="text-right">Payé</th>
              <th class="text-right">Reste</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
          <tfoot>
            <tr class="total-row">
              <td colspan="3"><strong>TOTAUX</strong></td>
              <td class="text-right"><strong>${this.stats.totalNet.toLocaleString()} GNF</strong></td>
              <td class="text-right"><strong>${this.stats.totalPaye.toLocaleString()} GNF</strong></td>
              <td class="text-right"><strong>${this.stats.totalReste.toLocaleString()} GNF</strong></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
        <div class="print-footer">
          <p>Document généré le ${today} - SGRH</p>
        </div>
      </div>
    `;

    printJS({
      printable: htmlContent,
      type: 'raw-html',
      documentTitle: `Paie_${periodLabel}`,
      style: this.getPrintStyles()
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
      .print-header h2 { color: #3b82f6; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; flex-wrap: wrap; }
      .stat { font-size: 11px; }
      .stat strong { color: #3b82f6; }
      .text-danger { color: #ef4444 !important; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
      th { background-color: #3b82f6; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .text-right { text-align: right; }
      .total-row { background-color: #eff6ff !important; font-weight: bold; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 9px; }
      .badge-paye { background: #22c55e; color: white; }
      .badge-partiel { background: #f59e0b; color: white; }
      .badge-nonpaye { background: #ef4444; color: white; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }
}
