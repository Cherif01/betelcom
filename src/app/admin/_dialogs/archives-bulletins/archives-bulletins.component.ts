import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate } from '@angular/animations';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ViewBulletinComponent } from '../view-bulletin/view-bulletin.component';
import printJS from 'print-js';

interface Bulletin {
  id: number;
  month: string;
  year: number;
  libelle: string;
  description?: string;
  status: boolean;
  created_at?: string;
  total_employees?: number;
  total_paye?: number;
  total_net?: number;
}

@Component({
  selector: 'app-archives-bulletins',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './archives-bulletins.component.html',
  styleUrl: './archives-bulletins.component.scss',
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(-10px)' }),
        animate('250ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class ArchivesBulletinsComponent implements OnInit {
  filterForm: FormGroup;
  loading = false;
  bulletins: Bulletin[] = [];

  // Mois disponibles
  moisOptions = [
    { value: '', label: 'Tous les mois' },
    { value: 'Janvier', label: 'Janvier' },
    { value: 'Février', label: 'Février' },
    { value: 'Mars', label: 'Mars' },
    { value: 'Avril', label: 'Avril' },
    { value: 'Mai', label: 'Mai' },
    { value: 'Juin', label: 'Juin' },
    { value: 'Juillet', label: 'Juillet' },
    { value: 'Août', label: 'Août' },
    { value: 'Septembre', label: 'Septembre' },
    { value: 'Octobre', label: 'Octobre' },
    { value: 'Novembre', label: 'Novembre' },
    { value: 'Décembre', label: 'Décembre' }
  ];

  // Années disponibles
  annees: number[] = [];

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    private dialog: MatDialog,
    public dialogRef: MatDialogRef<ArchivesBulletinsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.filterForm = this.fb.group({
      mois: [''],
      annee: ['']
    });
  }

  ngOnInit(): void {
    this.initYears();
    this.loadBulletins();

    // Récharger quand les filtres changent
    this.filterForm.valueChanges.subscribe(() => {
      this.loadBulletins();
    });
  }

  initYears(): void {
    const currentYear = new Date().getFullYear();
    this.annees = [];
    for (let y = currentYear; y >= currentYear - 5; y--) {
      this.annees.push(y);
    }
  }

  loadBulletins(): void {
    this.loading = true;
    const { mois, annee } = this.filterForm.value;

    // Appel API pour récupérer tous les bulletins
    this.api.getall('rh', 'init-bulletins').subscribe({
      next: (res: any) => {
        let bulletins = Array.isArray(res) ? res : res?.data ?? [];

        // Filtrer côté client si des filtres sont appliqués
        if (mois) {
          bulletins = bulletins.filter((b: Bulletin) => b.month === mois);
        }
        if (annee) {
          bulletins = bulletins.filter((b: Bulletin) => b.year === annee);
        }

        this.bulletins = bulletins;
        this.loading = false;
      },
      error: () => {
        this.bulletins = [];
        this.loading = false;
      }
    });
  }

  // Obtenir le label du mois (month est déjà une string)
  getMonthLabel(month: string): string {
    return month || '';
  }

  getStatusLabel(status: boolean): string {
    return status ? 'Ouvert' : 'Clôturé';
  }

  getStatusClass(status: boolean): string {
    return status ? 'status-open' : 'status-closed';
  }

  selectBulletin(bulletin: Bulletin): void {
    this.dialogRef.close(bulletin);
  }

  viewBulletin(bulletin: Bulletin, event: Event): void {
    event.stopPropagation();
    // Ouvrir le dialog de visualisation du bulletin
    this.dialog.open(ViewBulletinComponent, {
      width: '900px',
      maxWidth: '95vw',
      height: '90vh',
      data: {
        bulletin_id: bulletin.id,
        bulletin: bulletin
      }
    });
  }

  printBulletin(bulletin: Bulletin, event: Event): void {
    event.stopPropagation();

    const today = new Date().toLocaleDateString('fr-FR');
    const periodLabel = `${bulletin.month} ${bulletin.year}`;
    const htmlContent = `
      <div class="print-container">
        <div class="print-header">
          <h2>BULLETIN DE PAIE</h2>
          <p>${bulletin.libelle}</p>
          <p>Période: ${periodLabel}</p>
        </div>
        <div class="print-info">
          <p><strong>Statut:</strong> ${this.getStatusLabel(bulletin.status)}</p>
          <p><strong>Total Employés:</strong> ${bulletin.total_employees || 'N/A'}</p>
          <p><strong>Montant Net Total:</strong> ${(bulletin.total_net || 0).toLocaleString()} GNF</p>
          <p><strong>Total Payé:</strong> ${(bulletin.total_paye || 0).toLocaleString()} GNF</p>
        </div>
        <div class="print-footer">
          <p>Imprimé le ${today}</p>
        </div>
      </div>
    `;

    printJS({
      printable: htmlContent,
      type: 'raw-html',
      documentTitle: bulletin.libelle,
      style: `
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 40px; }
        .print-header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #3b82f6; padding-bottom: 20px; }
        .print-header h2 { color: #3b82f6; margin-bottom: 10px; }
        .print-info { margin: 20px 0; }
        .print-info p { margin: 8px 0; font-size: 14px; }
        .print-footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; }
      `
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }
}
