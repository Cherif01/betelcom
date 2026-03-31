import { ChangeDetectorRef, Component, ViewChild, AfterViewInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { Subscription } from 'rxjs';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { Html5Qrcode } from 'html5-qrcode';
import { MatDialog } from '@angular/material/dialog';
import { AddPresenceManuelComponent } from '../../../_dialogs/add-presence-manuel/add-presence-manuel.component';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { ExportService } from '../../../../shared/services/export/export.service';
import printJS from 'print-js';

interface PresenceStats {
  total: number;
  presents: number;
  absents: number;
  enPause: number;
  termines: number;
  enCours: number;
}

@Component({
  selector: 'app-attendance',
  imports: [SHARED_IMPORTS],
  templateUrl: './attendance.component.html',
  styleUrl: './attendance.component.scss',
})
export class AttendanceComponent implements AfterViewInit {
  private html5QrCode: Html5Qrcode | null = null;
  private subscriptions = new Subscription();

  scannerStarted = false;
  scanResult: string | null = null;
  loading = false;

  rhProfile: any = null;

  defaultPhoto =
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQke85O3xQPfUuATygB-kvhAZh7JY2oGxrLdJjtpBcZjJVx65RwhdqpUpni0q5T9S608mE&usqp=CAU';

  // Forms
  pointageForm = new FormGroup({
    employee_id: new FormControl('', Validators.required),
    operation: new FormControl('', Validators.required),
  });

  listeEmployes: any[] = [];

  // DataSource et colonnes pour MatTable
  dataSource = new MatTableDataSource<any>([]);
  displayedColumns: string[] = ['no', 'employe', 'departement', 'heureArrivee', 'debutPause', 'finPause', 'heureDepart', 'statut'];

  // Statistiques
  stats: PresenceStats = {
    total: 0,
    presents: 0,
    absents: 0,
    enPause: 0,
    termines: 0,
    enCours: 0
  };

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private cdr: ChangeDetectorRef,
    private toastr: ToastrService,
    private dialog: MatDialog,
    private service: PublicServiceService,
    private exportService: ExportService
  ) {}

  ngOnInit(): void {
    this.loadEmployes();
    this.loadPresenceToday();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  // Charger liste employes
  loadEmployes() {
    this.service.getall('rh', 'employees').subscribe((res: any) => {
      this.listeEmployes = res.data;
    });
  }

  // Charger la presence du jour...
  loadPresenceToday() {
    this.service.getall('rh', 'pointages/today').subscribe((res: any) => {
      this.dataSource.data = res.data || [];
      this.calculateStats();
    });
  }

  // Calculer les statistiques
  calculateStats(): void {
    const data = this.dataSource.data;
    this.stats.total = data.length;
    this.stats.presents = data.filter((p: any) => p.heure_entree).length;
    this.stats.absents = data.filter((p: any) => !p.heure_entree).length;
    this.stats.enPause = data.filter((p: any) => p.debut_pause && !p.fin_pause && !p.heure_sortie).length;
    this.stats.termines = data.filter((p: any) => p.heure_sortie).length;
    this.stats.enCours = data.filter((p: any) => p.heure_entree && !p.heure_sortie).length;
  }

  // Filtrer
  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  sendMessage(id_employer: string) {}
  editPointage(id_employer: string) {}

  // Scanner
  startScanner(): void {
    if (this.scannerStarted) return;

    this.html5QrCode = new Html5Qrcode('reader');
    const config = { fps: 10, qrbox: { width: 300, height: 300 } };

    this.html5QrCode
      .start(
        { facingMode: 'environment' },
        config,
        (decodedText) => this.onScanSuccess(decodedText),
        () => {}
      )
      .then(() => (this.scannerStarted = true))
      .catch((err) => console.error('Erreur démarrage scanner:', err));
  }

  stopScanner(): void {
    if (!this.html5QrCode) return;
    this.html5QrCode
      .stop()
      .then(() => {
        this.html5QrCode?.clear();
        this.html5QrCode = null;
        this.scannerStarted = false;
        this.resetScan();
        this.cdr.detectChanges();
      })
      .catch((err) => console.error('Erreur arrêt scanner:', err));
  }

  // Sélection manuelle
  onSelectEmployee(code: string) {
    this.fetchProfile(code);
  }

  // Quand scan réussi
  private onScanSuccess(decodedText: string): void {
    this.scanResult = decodedText;
    this.playSound();
    this.fetchProfile(decodedText);
  }

  // Récupérer profil depuis API
  private fetchProfile(code: string): void {
    this.loading = true;

    const sub = this.service
      .getRH_Code('rh', 'employees/search', code)
      .subscribe({
        next: (response: any) => {
          this.rhProfile = response.data || null;
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.toastr.error('Employé introuvable', 'Erreur');
          this.loading = false;
          this.rhProfile = null;
        },
      });

    this.subscriptions.add(sub);
  }

  lastOperation: string | null = null;

  markArriver(id: string): void {
    this.pointageForm.patchValue({
      operation: 'arriver',
      employee_id: id,
    });
    const sub = this.service
      .create('rh', 'pointages/pointage', this.pointageForm.value)
      .subscribe({
        next: (response) => {
          if (response.status == 1) {
            this.toastr.success(response.message || 'Arrivée marquée', 'Succès');
            this.lastOperation = 'Arrivée';
            this.loadPresenceToday();
            this.fetchProfile(this.rhProfile.code_employee);
          } else {
            this.toastr.error(response.message, 'Erreur');
          }
        },
        error: () =>
          this.toastr.error('Erreur lors du marquage d\'arrivée', 'Erreur'),
      });

    this.subscriptions.add(sub);
  }

  markDepart(id: string): void {
    this.pointageForm.patchValue({
      operation: 'depart',
      employee_id: id,
    });

    const sub = this.service
      .create('rh', 'pointages/pointage', this.pointageForm.value)
      .subscribe({
        next: (response: any) => {
          if (response.status == 1) {
            this.toastr.success(
              `Départ marqué pour ${this.rhProfile.nom}`,
              'Succès'
            );
            this.lastOperation = 'Fin du travail';
            this.loadPresenceToday();
            this.fetchProfile(this.rhProfile.code_employee);
          } else {
            this.toastr.error(response.message, 'Erreur');
          }
        },
        error: (err) => console.log(err),
      });

    this.subscriptions.add(sub);
  }

  markPause(id: string): void {
    this.pointageForm.patchValue({
      operation: 'debut_pause',
      employee_id: id,
    });

    const sub = this.service
      .create('rh', 'pointages/pointage', this.pointageForm.value)
      .subscribe({
        next: () => {
          this.toastr.success(`Pause marquée pour ${this.rhProfile.nom}`, 'Succès');
          this.lastOperation = 'Pause';
          this.loadPresenceToday();
          this.fetchProfile(this.rhProfile.code_employee);
        },
        error: () =>
          this.toastr.error('Erreur lors du marquage de pause', 'Erreur'),
      });

    this.subscriptions.add(sub);
  }

  markFinPause(id: string): void {
    this.pointageForm.patchValue({
      operation: 'fin_pause',
      employee_id: id,
    });

    const sub = this.service
      .create('rh', 'pointages/pointage', this.pointageForm.value)
      .subscribe({
        next: () => {
          this.toastr.success(
            `Fin de pause marquée pour ${this.rhProfile.nom}`,
            'Succès'
          );
          this.lastOperation = 'Fin de pause';
          this.loadPresenceToday();
          this.fetchProfile(this.rhProfile.code_employee);
        },
        error: () =>
          this.toastr.error('Erreur lors du marquage de fin de pause', 'Erreur'),
      });

    this.subscriptions.add(sub);
  }

  // Reset
  private resetScan(): void {
    this.scanResult = null;
    this.rhProfile = null;
    this.loading = false;
    this.pointageForm.reset();
    this.cdr.detectChanges();
  }

  private playSound(): void {
    const audio = new Audio('/assets/sound/scan3.mp3');
    audio.load();
    audio.play();
  }

  openAddPresence() {
    this.dialog
      .open(AddPresenceManuelComponent, {
        width: '500px',
        height: 'auto',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.loadPresenceToday();
        }
      });
  }

  // Déterminer le statut
  getStatut(emp: any): string {
    if (!emp.heure_entree) return 'Absent';
    if (emp.heure_sortie) return 'Journée terminée';
    if (emp.debut_pause && !emp.fin_pause && !emp.heure_sortie) return 'En pause';
    if (emp.fin_pause && !emp.heure_sortie) return 'En cours (après pause)';
    if (emp.heure_entree && !emp.debut_pause && !emp.heure_sortie) return 'En cours de travail';
    return 'N/A';
  }

  getStatutClass(emp: any): string {
    if (!emp.heure_entree) return 'badge-absent';
    if (emp.heure_sortie) return 'badge-termine';
    if (emp.debut_pause && !emp.fin_pause && !emp.heure_sortie) return 'badge-pause';
    if (emp.fin_pause && !emp.heure_sortie) return 'badge-encours';
    if (emp.heure_entree && !emp.debut_pause && !emp.heure_sortie) return 'badge-present';
    return '';
  }

  // Export Excel
  exportToExcel(): void {
    const data = this.dataSource.filteredData;
    if (data.length === 0) {
      this.toastr.warning('Aucune donnée à exporter');
      return;
    }

    this.exportService.exportToExcel({
      filename: 'pointages_du_jour',
      title: 'Pointages du Jour - ' + new Date().toLocaleDateString('fr-FR'),
      columns: [
        { header: 'Code', key: 'employee.code_employee', width: 15 },
        { header: 'Prénom', key: 'employee.prenom', width: 15 },
        { header: 'Nom', key: 'employee.nom', width: 15 },
        { header: 'Département', key: 'departement.libelle', width: 20 },
        { header: 'Fonction', key: 'fonction.libelle', width: 20 },
        { header: 'Heure Arrivée', key: 'heure_entree', width: 15 },
        { header: 'Début Pause', key: 'debut_pause', width: 15 },
        { header: 'Fin Pause', key: 'fin_pause', width: 15 },
        { header: 'Heure Départ', key: 'heure_sortie', width: 15 }
      ],
      data: data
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
    const rows = data.map((emp: any, index: number) => `
      <tr>
        <td>${index + 1}</td>
        <td>${emp.employee?.code_employee || 'N/A'}</td>
        <td>${emp.employee?.prenom || ''} ${emp.employee?.nom || ''}</td>
        <td>${emp.departement?.libelle || 'Non affecté'}</td>
        <td>${emp.heure_entree || '-'}</td>
        <td>${emp.debut_pause || '-'}</td>
        <td>${emp.fin_pause || '-'}</td>
        <td>${emp.heure_sortie || '-'}</td>
        <td><span class="badge badge-${this.getStatutClass(emp)}">${this.getStatut(emp)}</span></td>
      </tr>
    `).join('');

    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>FEUILLE DE PRESENCE</h2>
          <p>Date: ${today} | Total: ${data.length} employé(s)</p>
        </div>
        <div class="stats-row">
          <span class="stat">Présents: <strong>${this.stats.presents}</strong></span>
          <span class="stat">Absents: <strong>${this.stats.absents}</strong></span>
          <span class="stat">En pause: <strong>${this.stats.enPause}</strong></span>
          <span class="stat">Terminés: <strong>${this.stats.termines}</strong></span>
        </div>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Code</th>
              <th>Employé</th>
              <th>Département</th>
              <th>Arrivée</th>
              <th>Début Pause</th>
              <th>Fin Pause</th>
              <th>Départ</th>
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
      documentTitle: 'Feuille_Presence_' + today,
      style: this.getPrintStyles()
    });
  }

  getPrintStyles(): string {
    return `
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: Arial, sans-serif; font-size: 12px; }
      .print-container { padding: 20px; }
      .print-header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #2c5f8d; padding-bottom: 10px; }
      .print-header h2 { color: #2c5f8d; margin-bottom: 5px; }
      .print-header p { color: #666; font-size: 11px; }
      .stats-row { display: flex; justify-content: center; gap: 20px; margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px; }
      .stat { font-size: 11px; }
      .stat strong { color: #2c5f8d; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
      th { background-color: #2c5f8d; color: white; }
      tr:nth-child(even) { background-color: #f9f9f9; }
      .badge { padding: 3px 8px; border-radius: 4px; font-size: 9px; }
      .badge-absent { background: #dc3545; color: white; }
      .badge-termine { background: #28a745; color: white; }
      .badge-pause { background: #ffc107; color: #333; }
      .badge-encours { background: #17a2b8; color: white; }
      .badge-present { background: #007bff; color: white; }
      .print-footer { text-align: center; margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; color: #666; font-size: 10px; }
    `;
  }

  ngOnDestroy(): void {
    this.stopScanner();
    this.subscriptions.unsubscribe();
  }
}
