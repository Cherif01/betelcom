import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import printJS from 'print-js';

@Component({
  selector: 'app-transaction-sheet',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './transaction-sheet.component.html',
  styleUrls: ['./transaction-sheet.component.scss'],
})
export class TransactionSheetComponent implements OnInit {
  dateAujourdhui = new Date();
  payment: any = null;
  demandes: any[] = [];
  validators: any[] = [];

  // Infos entreprise
  entreprise = {
    nom: 'BETELCOM GUINÉE',
    slogan: 'Solutions Télécoms & Technologies',
    adresse: 'Immeuble BETELCOM, Kaloum, Conakry',
    telephone: '+224 622 38 68 26',
    email: 'contact@betelcom.com',
    rccm: 'RCCM/GC-KAL/2015/B/12345',
    logo: 'assets/images/logos/betelcom-logo.png'
  };

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<TransactionSheetComponent>
  ) {}

  ngOnInit(): void {
    this.payment = this.data;
    this.extractDemandes();
    this.extractValidators();
  }

  /**
   * Extraire les demandes du paiement
   */
  private extractDemandes(): void {
    if (this.payment?.demandes && Array.isArray(this.payment.demandes)) {
      this.demandes = this.payment.demandes.map((d: any) => d.demande || d);
    }
  }

  /**
   * Extraire les validateurs uniques de toutes les évolutions
   * Affiche la fonction (service) au lieu du nom de la personne
   */
  private extractValidators(): void {
    const validatorsMap = new Map<string, any>();

    // Mapping service -> fonction affichée
    const functionByService: { [key: string]: string } = {
      'DAF': 'DAF',
      'GESTION DE CONTROLE': 'Gestion de Contrôle',
      'CONTROLE': 'Contrôle',
      'G.CONTROLE': 'Gestion de Contrôle',
      'G. CONTROLE': 'Gestion de Contrôle',
      'DIRECTION TECHNIQUE': 'Direction Technique',
      'D. TECHNIQUE': 'Direction Technique',
      'D.TECHNIQUE': 'Direction Technique',
      'DG': 'Directeur Général',
      'DGA': 'Directeur Général Adjoint',
      'DIRECTION GENERALE': 'Directeur Général',
    };

    // Parcourir toutes les demandes et leurs évolutions
    this.demandes.forEach((demande) => {
      if (demande.evolutions && Array.isArray(demande.evolutions)) {
        demande.evolutions.forEach((evo: any) => {
          if (evo.service && evo.status === 'accepter') {
            const serviceName = (evo.service?.libelle || evo.service?.name || '').toUpperCase().trim();
            const uniqueKey = serviceName || `service_${evo.service?.id || 'default'}`;

            if (!validatorsMap.has(uniqueKey)) {
              // Déterminer la fonction à afficher
              let fonction = serviceName;
              for (const [key, value] of Object.entries(functionByService)) {
                if (serviceName.includes(key) || key.includes(serviceName)) {
                  fonction = value;
                  break;
                }
              }

              validatorsMap.set(uniqueKey, {
                id: evo.service?.id,
                name: fonction, // Afficher la fonction au lieu du nom
                signature: evo.user?.signature,
                service: evo.service?.libelle || 'N/A',
                date: evo.action_date,
                status: evo.status
              });
            }
          }
        });
      }
    });

    this.validators = Array.from(validatorsMap.values());
  }

  /**
   * Obtenir le label du statut paiement
   */
  getPaymentStatusLabel(): string {
    const status = this.payment?.status;
    const labels: Record<number, string> = {
      0: 'En attente - Gestion de Contrôle',
      1: 'Validé - Direction Technique',
      2: 'Validé - DGA/DG',
      3: 'Paiement Validé'
    };
    return labels[status] || 'En cours';
  }

  /**
   * Obtenir la classe du statut
   */
  getPaymentStatusClass(): string {
    const status = this.payment?.status;
    const classes: Record<number, string> = {
      0: 'status-pending',
      1: 'status-validated',
      2: 'status-approved',
      3: 'status-confirmed'
    };
    return classes[status] || 'status-pending';
  }

  /**
   * Calculer le total d'une demande
   */
  calculateDemandeTotal(demande: any): number {
    if (!demande.details || !Array.isArray(demande.details)) return 0;
    return demande.details.reduce((sum: number, item: any) => {
      const prix = parseFloat(item.unit_price || 0);
      const qte = parseInt(item.nombre || 0, 10);
      return sum + (prix * qte);
    }, 0);
  }

  /**
   * Calculer le total général
   */
  calculateGrandTotal(): number {
    return this.demandes.reduce((sum, demande) => {
      return sum + this.calculateDemandeTotal(demande);
    }, 0);
  }

  /**
   * Formater un montant en GNF
   */
  formatMontant(montant: number | string): string {
    const num = typeof montant === 'string' ? parseFloat(montant) : montant;
    return new Intl.NumberFormat('fr-FR').format(num || 0) + ' GNF';
  }

  /**
   * Formater une date
   */
  formatDate(date: string): string {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  /**
   * Obtenir l'icône du type de demande
   */
  getTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      ACHAT: 'shopping_cart',
      REQUISITION: 'request_quote',
      MISSION: 'flight_takeoff',
      FOURNITURE: 'inventory_2'
    };
    return icons[type?.toUpperCase()] || 'receipt_long';
  }

  /**
   * Obtenir un validateur par service
   */
  getValidatorByService(serviceName: string): any {
    return this.validators.find(v =>
      v.service?.toUpperCase().includes(serviceName.toUpperCase()) ||
      serviceName.toUpperCase().includes(v.service?.toUpperCase())
    );
  }

  /**
   * Imprimer la fiche de transaction
   */
  imprimer(): void {
    printJS({
      printable: 'transaction-sheet-content',
      type: 'html',
      scanStyles: false,
      style: this.getPrintStyles()
    });
  }

  /**
   * Styles d'impression
   */
  private getPrintStyles(): string {
    return `
      @page {
        size: A4;
        margin: 10mm;
      }
      @media print {
        html, body {
          width: 210mm;
          height: 297mm;
          margin: 0;
          padding: 0;
        }
      }
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body {
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 11px;
        line-height: 1.4;
        color: #333;
        background: #fff;
      }
      .transaction-sheet {
        width: 100%;
        padding: 15px;
        background: #fff;
      }

      /* === HEADER === */
      .sheet-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        padding: 15px;
        background: linear-gradient(135deg, #1e40af 0%, #1e3a8a 100%);
        color: white;
        border-radius: 8px;
        margin-bottom: 20px;
      }
      .company-info {
        display: flex;
        align-items: center;
        gap: 15px;
      }
      .company-logo {
        flex-shrink: 0;
      }
      .company-logo img,
      .company-logo svg {
        width: 60px;
        height: 60px;
        object-fit: contain;
        border-radius: 8px;
      }
      .company-details {
        color: white;
      }
      .company-details h1 {
        font-size: 18px;
        font-weight: bold;
        margin-bottom: 2px;
        color: white !important;
      }
      .company-details .slogan {
        font-size: 10px;
        opacity: 0.9;
        font-style: italic;
        color: white !important;
      }
      .company-details .contacts {
        font-size: 9px;
        opacity: 0.8;
        margin-top: 5px;
        color: white !important;
      }
      .company-details p {
        color: white !important;
        margin: 0;
      }
      .doc-info {
        text-align: right;
        color: white;
      }
      .doc-title {
        font-size: 16px;
        font-weight: bold;
        margin-bottom: 8px;
        color: white !important;
      }
      .doc-ref {
        background: rgba(255,255,255,0.2);
        padding: 5px 12px;
        border-radius: 4px;
        font-weight: bold;
        font-size: 12px;
        color: white !important;
      }
      .doc-date {
        font-size: 10px;
        margin-top: 8px;
        opacity: 0.9;
        color: white !important;
      }

      /* === STATUS BADGE === */
      .status-badge {
        display: inline-block;
        padding: 4px 12px;
        border-radius: 20px;
        font-size: 10px;
        font-weight: 600;
        margin-top: 8px;
      }
      .status-pending { background: #fef3c7; color: #92400e; }
      .status-validated { background: #dbeafe; color: #1e40af; }
      .status-approved { background: #e0f2fe; color: #0369a1; }
      .status-confirmed { background: #d1fae5; color: #065f46; }

      /* === MAT-ICON (hide in print) === */
      mat-icon {
        display: none !important;
      }

      /* === PAYMENT INFO GRID === */
      .payment-info-grid {
        display: flex;
        gap: 12px;
        margin-bottom: 20px;
      }
      .info-card {
        flex: 1;
        padding: 12px;
        background: #f8fafc;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
      }
      .info-card.highlight {
        background: linear-gradient(135deg, rgba(30, 64, 175, 0.1) 0%, rgba(30, 64, 175, 0.05) 100%);
        border-color: rgba(30, 64, 175, 0.2);
      }
      .info-label {
        font-size: 9px;
        color: #6b7280;
        text-transform: uppercase;
        margin-bottom: 4px;
      }
      .info-value {
        font-size: 12px;
        font-weight: 600;
        color: #1f2937;
      }
      .info-card.highlight .info-value {
        color: #1e40af;
        font-size: 14px;
      }

      /* === SECTION TITLE === */
      .section-title {
        font-size: 12px;
        font-weight: 600;
        color: #374151;
        margin-bottom: 12px;
        padding-bottom: 8px;
        border-bottom: 2px solid #e5e7eb;
      }

      /* === DEMANDES CONTAINER === */
      .demandes-container {
        margin-bottom: 20px;
      }

      /* === DEMANDE SECTION === */
      .demande-section {
        margin-bottom: 20px;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        overflow: hidden;
      }
      .demande-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 15px;
        background: #f8fafc;
        border-bottom: 1px solid #e5e7eb;
      }
      .demande-ref {
        font-weight: 600;
        color: #1e40af;
      }
      .demande-type {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 10px;
        color: #64748b;
      }
      .demande-type mat-icon { display: none; }
      .demande-type::before {
        content: "•";
        color: #3b82f6;
      }

      /* === TABLE === */
      .details-table {
        width: 100%;
        border-collapse: collapse;
      }
      .details-table thead {
        background: #1e40af;
        color: white;
      }
      .details-table th {
        padding: 8px 10px;
        text-align: left;
        font-size: 9px;
        font-weight: 600;
        text-transform: uppercase;
      }
      .details-table th:nth-child(1) { width: 5%; text-align: center; }
      .details-table th:nth-child(2) { width: 45%; }
      .details-table th:nth-child(3) { width: 10%; text-align: center; }
      .details-table th:nth-child(4) { width: 10%; text-align: center; }
      .details-table th:nth-child(5) { width: 15%; text-align: right; }
      .details-table th:nth-child(6) { width: 15%; text-align: right; }
      .details-table tbody tr:nth-child(even) {
        background: #f8fafc;
      }
      .details-table td {
        padding: 8px 10px;
        font-size: 10px;
        border-bottom: 1px solid #f1f5f9;
      }
      .details-table td:nth-child(1) { text-align: center; color: #64748b; }
      .details-table td:nth-child(3) { text-align: center; font-weight: 600; }
      .details-table td:nth-child(4) { text-align: center; color: #64748b; }
      .details-table td:nth-child(5) { text-align: right; }
      .details-table td:nth-child(6) { text-align: right; font-weight: 600; color: #1e40af; }
      .demande-total {
        text-align: right;
        padding: 10px 15px;
        background: #f1f5f9;
        font-weight: 600;
      }
      .demande-total span {
        color: #1e40af;
        font-size: 12px;
      }

      /* === GRAND TOTAL === */
      .grand-total-section {
        background: linear-gradient(135deg, #1e40af 0%, #1e3a8a 100%);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 20px;
      }
      .grand-total-label {
        font-size: 14px;
        font-weight: 600;
      }
      .grand-total-value {
        font-size: 20px;
        font-weight: bold;
      }

      /* === CHEQUE SECTION === */
      .cheque-section {
        margin-bottom: 20px;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        overflow: hidden;
      }
      .cheque-header {
        padding: 10px 15px;
        background: #fef3c7;
        border-bottom: 1px solid #fcd34d;
        font-weight: 600;
        color: #92400e;
      }
      .cheque-content {
        padding: 15px;
        text-align: center;
      }
      .cheque-image {
        max-width: 100%;
        max-height: 200px;
        border: 2px solid #e5e7eb;
        border-radius: 8px;
      }

      /* === SIGNATURES === */
      .signatures-section {
        margin-top: 20px;
      }
      .signatures-title {
        font-size: 12px;
        font-weight: 600;
        color: #374151;
        margin-bottom: 10px;
        padding-bottom: 5px;
        border-bottom: 2px solid #e5e7eb;
      }
      .signatures-grid {
        display: flex;
        justify-content: space-between;
        gap: 15px;
      }
      .signature-card {
        flex: 1;
        text-align: center;
        padding: 15px;
        background: #f8fafc;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
      }
      .signature-service {
        font-size: 9px;
        color: #64748b;
        text-transform: uppercase;
        margin-bottom: 5px;
      }
      .signature-name {
        font-weight: 600;
        font-size: 11px;
        color: #1f2937;
        margin-bottom: 10px;
      }
      .signature-image {
        max-width: 80px;
        max-height: 40px;
        object-fit: contain;
      }
      .signature-placeholder {
        height: 40px;
        border-bottom: 1px dashed #d1d5db;
        margin: 0 20px;
      }
      .signature-box {
        min-height: 50px;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 10px;
      }
      .signature-status {
        font-size: 10px;
        font-weight: 600;
        color: #10b981;
      }
      .signature-status.pending {
        color: #9ca3af;
      }
      .signature-card.validated {
        background: linear-gradient(135deg, rgba(16, 185, 129, 0.05) 0%, rgba(16, 185, 129, 0.1) 100%);
        border-color: rgba(16, 185, 129, 0.3);
      }
      .signature-date {
        font-size: 8px;
        color: #9ca3af;
        margin-top: 5px;
      }

      /* === DEMANDE INFO === */
      .demande-info {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .demande-index {
        width: 24px;
        height: 24px;
        background: #1e40af;
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 600;
      }
      .demande-meta {
        text-align: right;
      }
      .demande-by {
        display: block;
        font-size: 11px;
        font-weight: 500;
        color: #374151;
      }
      .demande-date {
        font-size: 9px;
        color: #6b7280;
      }
      .demande-description {
        padding: 10px 15px;
        font-size: 10px;
        color: #4b5563;
        background: #fffbeb;
        border-bottom: 1px solid #e5e7eb;
      }

      /* === FOOTER === */
      .sheet-footer {
        margin-top: 25px;
        padding-top: 15px;
        border-top: 1px solid #e5e7eb;
        text-align: center;
        font-size: 9px;
        color: #9ca3af;
      }

      /* === HIDE BUTTONS === */
      .no-print, .dialog-actions {
        display: none !important;
      }
    `;
  }

  /**
   * Fermer le dialog
   */
  close(): void {
    this.dialogRef.close();
  }
}
