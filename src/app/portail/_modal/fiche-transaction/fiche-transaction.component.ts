import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import printJS from 'print-js';

export interface Signataire {
  role: string;
  nom: string;
  date: string;
}

export interface LigneDemande {
  reference: string;
  description: string;
  montant: number;
}

export interface FicheTransaction {
  payeA: string;
  dateTransaction: string;
  numeroTransaction: string;
  referenceChq: string;
  description: string;
  lignes: LigneDemande[];
  totalMontant: number;
  devise: string;
  signataires: Signataire[];
  beneficiaire: string;
  dateBeneficiaire: string;
  chequeUrl?: string;
}

@Component({
  selector: 'app-fiche-transaction',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './fiche-transaction.component.html',
  styleUrl: './fiche-transaction.component.scss',
})
export class FicheTransactionComponent implements OnInit {
  transaction: FicheTransaction = {
    payeA: '',
    dateTransaction: '',
    numeroTransaction: '',
    referenceChq: '',
    description: '',
    lignes: [],
    totalMontant: 0,
    devise: 'GNF',
    signataires: [],
    beneficiaire: '',
    dateBeneficiaire: '',
  };

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<FicheTransactionComponent>
  ) {}

  ngOnInit(): void {
    this.buildTransaction();
  }

  /**
   * Construire les donnees de la fiche a partir du paiement
   */
  private buildTransaction(): void {
    const payment = this.data;
    console.log('📄 Donnees reçues pour fiche transaction:', payment);

    // Extraire les demandes - plusieurs formats possibles
    let demandes: any[] = [];
    if (payment?.demandes && Array.isArray(payment.demandes)) {
      demandes = payment.demandes.map((d: any) => d.demande || d);
    } else if (payment?.evolutions) {
      // Si c'est une demande directe avec evolutions
      demandes = [payment];
    }

    // Extraire le createur/beneficiaire
    const createdBy = payment?.createdBy || demandes[0]?.createdBy;
    const beneficiaire = createdBy?.name || 'N/A';

    // Extraire les signataires des evolutions
    const signataires = this.extractSignataires(demandes, payment);

    // Construire les lignes du tableau des demandes
    const lignes: LigneDemande[] = demandes.map((d: any) => ({
      reference: d.reference || 'N/A',
      description: d.description || '-',
      montant: Number(d.total_brut || d.montant_total || d.montant || 0),
    }));

    // Calculer le total
    const totalMontant = Number(payment?.montant) || lignes.reduce((sum, l) => sum + l.montant, 0);

    this.transaction = {
      payeA: beneficiaire,
      dateTransaction: this.formatDate(payment?.created_at),
      numeroTransaction: payment?.reference || '',
      referenceChq: payment?.reference || '',
      description: payment?.description || '',
      lignes: lignes,
      totalMontant: totalMontant,
      devise: 'GNF',
      signataires: signataires,
      beneficiaire: beneficiaire,
      dateBeneficiaire: this.formatDate(payment?.updated_at || payment?.created_at),
      chequeUrl: payment?.cheque || '',
    };

    console.log('📋 Transaction construite:', this.transaction);
  }

  /**
   * Extraire les signataires des evolutions des demandes
   */
  private extractSignataires(demandes: any[], payment?: any): Signataire[] {
    const signatairesMap = new Map<string, Signataire>();

    // Roles par ordre de validation selon le service
    const rolesByService: { [key: string]: string } = {
      'DAF': 'Prepare par',
      'GESTION DE CONTROLE': 'Verifie par (G. Controle)',
      'CONTROLE': 'Verifie par (Controle)',
      'G.CONTROLE': 'Verifie par (G. Controle)',
      'G. CONTROLE': 'Verifie par (G. Controle)',
      'DIRECTION TECHNIQUE': 'Verifie par (D. Technique)',
      'D. TECHNIQUE': 'Verifie par (D. Technique)',
      'D.TECHNIQUE': 'Verifie par (D. Technique)',
      'DG': 'Approuve par (DG)',
      'DGA': 'Approuve par (DGA)',
      'DIRECTION GENERALE': 'Approuve par (DG)',
    };

    // Fonction pour ajouter un signataire
    const addSignataire = (evo: any) => {
      if (!evo?.user) return;

      // Accepter plusieurs statuts de validation
      const validStatuses = ['accepter', 'accepted', 'valider', 'validated', 'approuver', 'approved'];
      const evoStatus = (evo.status || evo.etat || '').toLowerCase();

      if (!validStatuses.some(s => evoStatus.includes(s))) return;

      const uniqueKey = `${evo.user.id}_${evo.service?.id || 'default'}`;
      if (signatairesMap.has(uniqueKey)) return;

      const serviceName = (evo.service?.libelle || evo.service?.name || '').toUpperCase().trim();
      let role = 'Verifie par';

      // Determiner le role selon le service
      for (const [key, value] of Object.entries(rolesByService)) {
        if (serviceName.includes(key) || key.includes(serviceName)) {
          role = value;
          break;
        }
      }

      signatairesMap.set(uniqueKey, {
        role: role,
        nom: evo.user.name || evo.user.nom || 'N/A',
        date: this.formatDate(evo.action_date || evo.created_at || evo.date),
      });
    };

    // Extraire des demandes
    demandes.forEach((demande) => {
      if (demande?.evolutions && Array.isArray(demande.evolutions)) {
        demande.evolutions.forEach(addSignataire);
      }
    });

    // Extraire aussi du payment directement si disponible
    if (payment?.evolutions && Array.isArray(payment.evolutions)) {
      payment.evolutions.forEach(addSignataire);
    }

    const result = Array.from(signatairesMap.values());
    console.log('👥 Signataires extraits:', result);

    // Si aucun signataire, ajouter des placeholders
    if (result.length === 0) {
      return [
        { role: 'Prepare par', nom: '________________', date: '____/____/________' },
        { role: 'Verifie par', nom: '________________', date: '____/____/________' },
        { role: 'Approuve par', nom: '________________', date: '____/____/________' },
      ];
    }

    return result;
  }

  /**
   * Calculer le total des demandes
   */
  private calculateTotal(demandes: any[]): number {
    return demandes.reduce((sum, d) => {
      const montant = Number(d.total_brut || d.montant_total || d.montant || 0);
      return sum + montant;
    }, 0);
  }

  /**
   * Formater une date en format FR
   * Gere le format dd-MM-yyyy HH:mm:ss de l'API
   */
  formatDate(date: string | Date): string {
    if (!date) return 'N/A';

    let d: Date;

    if (typeof date === 'string') {
      // Essayer le format dd-MM-yyyy HH:mm:ss
      const match = date.match(/^(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2}):?(\d{2})?)?$/);
      if (match) {
        const [, day, month, year, hour = '0', minute = '0'] = match;
        d = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
      } else {
        // Essayer le parsing standard
        d = new Date(date);
      }
    } else {
      d = new Date(date);
    }

    // Verifier si la date est valide
    if (isNaN(d.getTime())) {
      return 'N/A';
    }

    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  /**
   * Formater un montant
   */
  formatMontant(montant: number): string {
    return new Intl.NumberFormat('fr-FR').format(montant || 0);
  }

  /**
   * Imprimer la fiche
   */
  imprimer(): void {
    printJS({
      printable: 'fiche-transaction-content',
      type: 'html',
      scanStyles: false,
      style: this.getPrintStyles(),
    });
  }

  /**
   * Styles d'impression
   */
  private getPrintStyles(): string {
    return `
      @page {
        size: A4;
        margin: 12mm 15mm;
      }
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      body {
        font-family: 'Segoe UI', 'Roboto', Arial, sans-serif;
        font-size: 11px;
        color: #1E293B;
        background: white;
      }
      .fiche-wrapper {
        padding: 0;
        background: white;
        width: 100%;
      }
      .fiche-card {
        width: 100%;
        background: white;
        border-top: 4px solid #E8871A;
      }

      /* HEADER */
      .fiche-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 15px 20px;
        border-bottom: 1px solid #CBD5E1;
        background: linear-gradient(135deg, white 70%, #FFF3E0 100%);
      }
      .logo-text {
        font-size: 20px;
        font-weight: 900;
      }
      .logo-bete { color: #1A2B4A; }
      .logo-com { color: #E8871A; }
      .logo-signal {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        margin-left: 2px;
        vertical-align: middle;
      }
      .logo-signal span {
        display: inline-block;
        width: 3px;
        background: #E8871A;
        border-radius: 1px;
      }
      .logo-signal span:nth-child(1) { height: 4px; }
      .logo-signal span:nth-child(2) { height: 7px; }
      .logo-signal span:nth-child(3) { height: 10px; }
      .fiche-title-zone { text-align: right; }
      .fiche-title {
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 1.5px;
        color: #1A2B4A;
        margin: 0 0 4px;
        text-transform: uppercase;
      }
      .title-underline {
        height: 2px;
        background: linear-gradient(90deg, #E8871A, #C46A0A);
        width: 50%;
        margin-left: auto;
      }

      /* BODY */
      .fiche-body {
        padding: 18px 20px;
      }

      /* INFO GRID */
      .info-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px 20px;
        margin-bottom: 18px;
        padding: 14px;
        background: #F1F5F9;
        border-radius: 6px;
        border-left: 3px solid #E8871A;
      }
      .info-item {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .info-label {
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 1px;
        text-transform: uppercase;
        color: #64748B;
      }
      .info-value {
        font-size: 12px;
        font-weight: 600;
        color: #1E293B;
      }
      .info-value.highlight {
        color: #1A2B4A;
        font-weight: 700;
      }

      /* SECTION TITLE */
      .section-title {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 1px;
        text-transform: uppercase;
        color: #1A2B4A;
        margin: 0 0 8px;
        padding-bottom: 5px;
        border-bottom: 1px solid #CBD5E1;
      }

      /* TOTAL BANNER */
      .total-banner {
        margin-bottom: 18px;
        padding: 18px 24px;
        background: linear-gradient(135deg, #1A2B4A 0%, #2D4A7A 100%) !important;
        border-radius: 8px;
        border-left: 5px solid #E8871A;
      }
      .total-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .total-banner .total-label {
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 2px;
        text-transform: uppercase;
        color: rgba(255, 255, 255, 0.85);
      }
      .total-banner .total-value {
        font-size: 26px;
        font-weight: 900;
        color: #E8871A;
        letter-spacing: 1px;
      }

      /* TABLEAU DES DEMANDES */
      .demandes-section {
        margin-bottom: 14px;
      }
      .demandes-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10px;
      }
      .demandes-table thead tr {
        background: #1A2B4A !important;
      }
      .demandes-table th {
        padding: 8px 10px;
        text-align: left;
        font-weight: 700;
        color: white;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .demandes-table th.col-num { width: 25px; text-align: center; }
      .demandes-table th.col-ref { width: 130px; }
      .demandes-table th.col-montant { width: 90px; text-align: right; }
      .demandes-table tbody tr {
        border-bottom: 1px solid #CBD5E1;
      }
      .demandes-table tbody tr:nth-child(even) {
        background: #F8FAFC;
      }
      .demandes-table td {
        padding: 6px 10px;
        color: #1E293B;
      }
      .demandes-table td.col-num { text-align: center; color: #64748B; }
      .demandes-table td.col-ref { font-weight: 600; color: #1A2B4A; }
      .demandes-table td.col-desc {
        max-width: 180px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .demandes-table td.col-montant { text-align: right; font-weight: 600; }

      /* DIVIDER */
      .section-divider {
        height: 1px;
        background: linear-gradient(90deg, #E8871A 0%, #CBD5E1 50%, transparent 100%);
        margin: 14px 0;
      }

      /* SIGNATURES TABLE */
      .signatures-section {
        margin-bottom: 14px;
      }
      .signatures-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10px;
      }
      .signatures-table thead tr {
        background: #1A2B4A !important;
      }
      .signatures-table th {
        padding: 10px 12px;
        text-align: left;
        font-weight: 700;
        color: white;
        font-size: 9px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .signatures-table th.col-role { width: 25%; }
      .signatures-table th.col-name { width: 30%; }
      .signatures-table th.col-date { width: 20%; }
      .signatures-table th.col-signature { width: 25%; text-align: center; }
      .signatures-table tbody tr {
        border-bottom: 1px solid #CBD5E1;
      }
      .signatures-table tbody tr:nth-child(even) {
        background: #F8FAFC;
      }
      .signatures-table td {
        padding: 10px 12px;
        color: #1E293B;
        vertical-align: middle;
      }
      .signatures-table td.col-role {
        font-weight: 700;
        color: #C46A0A;
        text-transform: uppercase;
        font-size: 9px;
        letter-spacing: 0.5px;
      }
      .signatures-table td.col-name {
        font-weight: 700;
        color: #1A2B4A;
        font-size: 11px;
      }
      .signatures-table td.col-date {
        color: #64748B;
        font-size: 9px;
      }
      .signatures-table td.col-signature .sig-zone {
        height: 32px;
        border: 1px dashed #CBD5E1;
        border-radius: 3px;
        background: white;
      }

      /* BENEFICIAIRE */
      .beneficiaire-section {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        padding: 10px 14px;
        background: linear-gradient(135deg, rgba(232, 135, 26, 0.1) 0%, rgba(232, 135, 26, 0.05) 100%);
        border-radius: 5px;
        border: 1px solid rgba(232, 135, 26, 0.3);
      }
      .benef-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .benef-label {
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 1px;
        text-transform: uppercase;
        color: #C46A0A;
      }
      .benef-name {
        font-size: 13px;
        font-weight: 800;
        color: #1A2B4A;
      }
      .benef-date {
        font-size: 9px;
        color: #64748B;
      }
      .benef-sig {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 100px;
      }
      .benef-sig .sig-label {
        font-size: 8px;
        font-weight: 700;
        letter-spacing: 0.5px;
        text-transform: uppercase;
        color: #64748B;
      }
      .benef-sig .sig-zone {
        height: 30px;
        border: 1px dashed #CBD5E1;
        border-radius: 3px;
        background: white;
      }

      /* FOOTER */
      .fiche-footer {
        background: #1A2B4A !important;
        padding: 8px 20px;
        text-align: center;
      }
      .fiche-footer p {
        font-size: 7px;
        line-height: 1.5;
        color: rgba(255,255,255,0.6);
        margin: 0;
        letter-spacing: 0.3px;
      }

      /* HIDE */
      .no-print, .dialog-actions, mat-icon { display: none !important; }
    `;
  }

  /**
   * Fermer le dialog
   */
  close(): void {
    this.dialogRef.close();
  }
}
