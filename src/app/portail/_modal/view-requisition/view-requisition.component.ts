import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
  MatDialogModule,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { FormsModule } from '@angular/forms';
import printJS from 'print-js';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { RejectDialogComponent } from '../reject-dialog/reject-dialog.component';

@Component({
  selector: 'app-view-requisition',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    FormsModule,
  ],
  templateUrl: './view-requisition.component.html',
  styleUrl: './view-requisition.component.scss',
})
export class ViewRequisitionComponent implements OnInit {
  dateAujourdhui = new Date();
  FactureContent: any[] = [];

  // Actions
  currentUser: any = null;
  isProcessing = false;
  processingAction = '';
  userLoaded = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<ViewRequisitionComponent>,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.loadCurrentUser();
  }

  private loadCurrentUser(): void {
    // Charger depuis l'API pour avoir les services
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        if (res && res.data) {
          this.currentUser = res.data;
          this.userLoaded = true;
          console.log('User loaded:', this.currentUser);
          console.log('User services:', this.currentUser?.services);
          console.log('Current service demande:', this.data.currentService);
          console.log('Can validate:', this.canValidate());
        }
      },
      error: (err) => {
        console.error('Erreur chargement user:', err);
        // Fallback sur localStorage
        const userStr = localStorage.getItem('user');
        if (userStr) {
          try {
            this.currentUser = JSON.parse(userStr);
          } catch (e) {}
        }
        this.userLoaded = true;
      }
    });
  }

  // Vérifier si l'utilisateur est du service actuel
  isCurrentServiceMine(): boolean {
    if (!this.currentUser?.services || !this.data.currentService?.id) {
      return false;
    }
    return this.currentUser.services.some(
      (srv: any) => srv.id === this.data.currentService.id
    );
  }

  // Obtenir le dernier statut
  getLastStatus(): string {
    return this.data.currentService?.status || '';
  }

  // Peut valider
  canValidate(): boolean {
    if (!this.userLoaded) return false;
    const result = this.isCurrentServiceMine() && this.getLastStatus() === 'en attente';
    console.log('canValidate check:', {
      isCurrentServiceMine: this.isCurrentServiceMine(),
      lastStatus: this.getLastStatus(),
      result
    });
    return result;
  }

  // Peut envoyer
  canSend(): boolean {
    if (!this.userLoaded) return false;
    const status = this.getLastStatus();
    return this.isCurrentServiceMine() && status === 'accepter';
  }

  ngOnInit(): void {
    console.log('Données reçues:', this.data);

    if (this.data.details && this.data.details.length > 0) {
      // Dédupliquer les détails par ID pour éviter les doublons
      this.FactureContent = this.deduplicateDetails(this.data.details);
    }
  }

  /**
   * Dédupliquer les détails par ID
   */
  private deduplicateDetails(details: any[]): any[] {
    const seen = new Map<number, any>();
    details.forEach((item) => {
      if (item.id && !seen.has(item.id)) {
        seen.set(item.id, item);
      } else if (!item.id) {
        // Si pas d'ID, utiliser la désignation comme clé
        const key = `${item.designation}-${item.nombre}-${item.prix_unitaire || item.unit_price}`;
        if (!seen.has(key as any)) {
          seen.set(key as any, item);
        }
      }
    });
    return Array.from(seen.values());
  }

  /**
   * Calculer le total (somme des montants/prix_unitaire)
   */
  calculateTotal(): number {
    return this.FactureContent.reduce((sum, item) => {
      const montant = parseFloat(
        item.prix_unitaire || item.montant || item.unit_price || 0
      );
      return sum + montant;
    }, 0);
  }

  /**
   * Formater un nombre en GNF
   */
  fmt(n: number | string): string {
    const num = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('fr-FR').format(num || 0) + ' GNF';
  }

  /**
   * Imprimer la facture avec tous les styles
   */
  imprimerFacture(): void {
    printJS({
      printable: 'requisition-section',
      type: 'html',
      scanStyles: false,
      style: `
        @page {
          size: A4;
          margin: 10mm;
        }
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          font-family: Arial, Helvetica, sans-serif;
          font-size: 12px;
          line-height: 1.4;
          color: #333;
          background: #fff;
        }
        .bon-commande {
          width: 100%;
          padding: 15px;
          background: #fff;
        }
        .watermark {
          display: none;
        }

        /* === HEADER ROW === */
        .header-row {
          display: table;
          width: 100%;
          margin-bottom: 20px;
          padding-bottom: 12px;
          border-bottom: 2px solid #2563eb;
        }
        .company-block {
          display: table-cell;
          width: 55%;
          vertical-align: top;
        }
        .company-block > .logo {
          display: inline-block;
          width: 50px;
          height: 50px;
          vertical-align: top;
          margin-right: 10px;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          padding: 3px;
        }
        .company-details {
          display: inline-block;
          vertical-align: top;
        }
        .company-details h2 {
          font-size: 16px;
          font-weight: 700;
          color: #2563eb;
          margin: 0 0 2px 0;
        }
        .company-tagline {
          font-size: 10px;
          color: #6b7280;
          margin: 0 0 4px 0;
        }
        .company-contacts p {
          font-size: 10px;
          color: #4b5563;
          margin: 1px 0;
        }
        .company-contacts mat-icon {
          display: none;
        }
        .rccm {
          font-size: 9px;
          color: #6b7280;
          margin-top: 3px;
        }
        .order-block {
          display: table-cell;
          width: 45%;
          vertical-align: top;
          text-align: right;
        }
        .order-block h1 {
          font-size: 16px;
          font-weight: 700;
          color: #2563eb;
          margin: 0 0 6px 0;
          text-transform: uppercase;
        }
        .order-number {
          display: inline-block;
          font-size: 12px;
          font-weight: 600;
          color: #1f2937;
          padding: 4px 10px;
          background: #dbeafe;
          border: 1px solid #2563eb;
          border-radius: 4px;
          margin-bottom: 6px;
        }
        .order-meta {
          font-size: 11px;
        }
        .meta-item {
          margin-bottom: 2px;
        }
        .meta-item .label {
          color: #6b7280;
          margin-right: 6px;
        }
        .meta-item .value {
          color: #1f2937;
          font-weight: 500;
        }
        .meta-item .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 3px;
          font-size: 10px;
          font-weight: 600;
        }
        .badge-draft {
          background: #ffedd5;
          color: #f97316;
          border: 1px solid #f97316;
        }
        .badge-approved {
          background: #dcfce7;
          color: #16a34a;
          border: 1px solid #16a34a;
        }

        /* === INFO GRID === */
        .info-grid {
          display: table;
          width: 100%;
          margin-bottom: 15px;
          border-collapse: separate;
          border-spacing: 8px 0;
        }
        .info-card {
          display: table-cell;
          width: 33.33%;
          padding: 8px 10px;
          background: #f9fafb;
          border: 1px solid #e5e7eb;
          vertical-align: top;
        }
        .card-title {
          font-size: 9px;
          font-weight: 600;
          color: #2563eb;
          text-transform: uppercase;
          margin-bottom: 4px;
        }
        .card-title mat-icon {
          display: none;
        }
        .card-content strong {
          font-size: 12px;
          color: #1f2937;
        }
        .card-content p {
          font-size: 10px;
          color: #4b5563;
          margin: 2px 0 0 0;
        }
        .card-content mat-icon {
          display: none;
        }

        /* === PRODUCTS TABLE === */
        .products-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 15px;
          border: 1px solid #d1d5db;
        }
        .products-table thead {
          background: #2563eb;
          color: #fff;
        }
        .products-table th {
          padding: 8px 10px;
          text-align: left;
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          border-right: 1px solid rgba(255,255,255,0.2);
        }
        .products-table th:last-child {
          border-right: none;
        }
        .products-table th.col-num {
          width: 35px;
          text-align: center;
        }
        .products-table th.col-qty {
          width: 70px;
          text-align: center;
        }
        .products-table th.col-total {
          width: 120px;
          text-align: right;
        }
        .products-table tbody tr {
          border-bottom: 1px solid #e5e7eb;
        }
        .products-table tbody tr:nth-child(even) {
          background: #f9fafb;
        }
        .products-table td {
          padding: 8px 10px;
          font-size: 11px;
          color: #1f2937;
          border-right: 1px solid #e5e7eb;
        }
        .products-table td:last-child {
          border-right: none;
        }
        .products-table td.col-num {
          text-align: center;
          color: #6b7280;
        }
        .products-table td.col-designation {
          font-weight: 500;
        }
        .products-table td.col-qty {
          text-align: center;
          font-weight: 600;
        }
        .products-table td.col-total {
          text-align: right;
          font-weight: 600;
          color: #2563eb;
        }
        .products-table tfoot tr.row-total {
          background: #2563eb;
          color: #fff;
        }
        .products-table tfoot td {
          padding: 10px;
          font-size: 12px;
          font-weight: 700;
        }
        .products-table tfoot td:last-child {
          text-align: right;
          font-size: 13px;
        }

        /* === VALIDATIONS === */
        .validations-section {
          margin-top: 20px;
          page-break-inside: avoid;
        }
        .section-title {
          font-size: 11px;
          font-weight: 600;
          color: #374151;
          margin-bottom: 8px;
          padding-bottom: 5px;
          border-bottom: 1px solid #e5e7eb;
        }
        .section-title mat-icon {
          display: none;
        }
        .validations-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #d1d5db;
        }
        .validations-table thead {
          background: #f3f4f6;
        }
        .validations-table th {
          padding: 6px 8px;
          text-align: left;
          font-size: 9px;
          font-weight: 600;
          text-transform: uppercase;
          color: #374151;
          border-bottom: 1px solid #d1d5db;
        }
        .validations-table th.col-date,
        .validations-table th.col-signature {
          text-align: center;
        }
        .validations-table td {
          padding: 6px 8px;
          font-size: 10px;
          color: #374151;
          border-bottom: 1px solid #e5e7eb;
        }
        .validations-table td.col-date {
          text-align: center;
          font-size: 9px;
          color: #6b7280;
        }
        .validations-table td.col-signature {
          text-align: center;
        }
        .validator-name {
          font-weight: 600;
          color: #1f2937;
          font-size: 10px;
        }
        .validator-role {
          font-size: 9px;
          color: #6b7280;
        }
        .signature-box-cell {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 25px;
        }
        .signature-svg {
          width: 60px;
          height: 20px;
        }
        .signature-img {
          max-width: 55px;
          max-height: 22px;
        }
        .signature-line {
          width: 50px;
          height: 1px;
          background: #d1d5db;
          margin: 0 auto;
        }
        .signature-rejected mat-icon {
          display: none;
        }
        .signature-rejected::after {
          content: "✗";
          color: #ef4444;
          font-size: 14px;
          font-weight: bold;
        }
        .row-approved {
          background: rgba(34, 197, 94, 0.05);
        }
        .row-rejected {
          background: rgba(239, 68, 68, 0.05);
        }
        .pending-row {
          color: #9ca3af;
        }

        /* === FOOTER === */
        .footer {
          margin-top: 20px;
          padding-top: 12px;
          border-top: 1px solid #e5e7eb;
          text-align: center;
        }
        .footer p {
          font-size: 11px;
          color: #6b7280;
        }
      `,
    });
  }

  /**
   * Accepter la demande
   */
  accepterDemande(): void {
    if (!this.canValidate()) {
      this.toastr.warning("Vous n'êtes pas habilité à valider cette demande", 'Accès refusé');
      return;
    }

    this.isProcessing = true;
    this.processingAction = 'accepting';

    this.service
      .getInURL('portail', 'init-demandes/approve', this.data.currentService.evolution_id, true)
      .subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success('Demande acceptée avec succès', 'Validation réussie');
            this.envoyerDemandeAuto();
          } else {
            this.isProcessing = false;
            this.processingAction = '';
            this.toastr.error(res.message, 'Erreur');
          }
        },
        error: (err) => {
          this.isProcessing = false;
          this.processingAction = '';
          console.error('Erreur validation:', err);
          this.toastr.error('Erreur lors de la validation', 'Erreur');
        },
      });
  }

  /**
   * Envoi automatique après acceptation
   */
  private envoyerDemandeAuto(): void {
    this.processingAction = 'sending';

    this.service
      .getInURL('portail', 'init-demandes/send', this.data.id, true)
      .subscribe({
        next: (response: any) => {
          if (response.status === 1) {
            this.toastr.success('Demande envoyée au service suivant', 'Succès');
          }
          setTimeout(() => {
            this.isProcessing = false;
            this.processingAction = '';
            this.dialogRef.close({ updated: true, action: 'accepted' });
          }, 1000);
        },
        error: (err: any) => {
          console.error('Erreur envoi automatique:', err);
          setTimeout(() => {
            this.isProcessing = false;
            this.processingAction = '';
            this.dialogRef.close({ updated: true, action: 'accepted' });
          }, 1000);
        },
      });
  }

  /**
   * Rejeter la demande
   */
  rejeterDemande(): void {
    if (!this.canValidate()) {
      this.toastr.warning("Vous n'êtes pas habilité à rejeter cette demande", 'Accès refusé');
      return;
    }

    this.dialog
      .open(RejectDialogComponent, {
        width: '600px',
        maxWidth: '95vw',
        disableClose: true,
        data: { demande: this.data },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result && result.motif) {
          this.isProcessing = true;
          this.processingAction = 'rejecting';

          const payload = { motif: result.motif };
          this.service
            .create('portail', `init-demandes/reject/${this.data.currentService.evolution_id}`, payload, true)
            .subscribe({
              next: (res: any) => {
                if (res.status === 1) {
                  this.toastr.success(res.message, 'Rejet confirmé');
                  setTimeout(() => {
                    this.isProcessing = false;
                    this.processingAction = '';
                    this.dialogRef.close({ updated: true, action: 'rejected' });
                  }, 1000);
                } else {
                  this.isProcessing = false;
                  this.processingAction = '';
                  this.toastr.error(res.message, 'Erreur');
                }
              },
              error: (err) => {
                this.isProcessing = false;
                this.processingAction = '';
                console.error('Erreur rejet:', err);
                this.toastr.error('Erreur lors du rejet', 'Erreur');
              },
            });
        }
      });
  }

  /**
   * Envoyer la demande au service suivant
   */
  envoyerDemande(): void {
    if (!this.canSend()) {
      this.toastr.warning("Vous n'êtes pas habilité à envoyer cette demande", 'Accès refusé');
      return;
    }

    this.isProcessing = true;
    this.processingAction = 'sending';

    this.service
      .getInURL('portail', 'init-demandes/send', this.data.id)
      .subscribe({
        next: (response: any) => {
          if (response.status === 1) {
            this.toastr.success(response.message, 'Succès');
            setTimeout(() => {
              this.isProcessing = false;
              this.processingAction = '';
              this.dialogRef.close({ updated: true, action: 'sent' });
            }, 1000);
          } else {
            this.isProcessing = false;
            this.processingAction = '';
            this.toastr.info(response.message, 'Erreur');
          }
        },
        error: (err: any) => {
          this.isProcessing = false;
          this.processingAction = '';
          console.error('Erreur envoi:', err);
          this.toastr.error("Erreur lors de l'envoi", 'Erreur');
        },
      });
  }

  /**
   * Fermer le dialog
   */
  close(): void {
    this.dialogRef.close();
  }
}
