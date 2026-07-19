import { Component, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormsModule } from '@angular/forms';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import printJS from 'print-js';

interface FormDataFacture {
  payeA: string;
  dateTransaction: string;
  noTransaction: string;
  montant: string;
  noCheque: string;
  description: string;
}

const CACHE_KEY = 'paiement_facture_cache';

@Component({
  selector: 'app-paiement-facture',
  standalone: true,
  imports: [SHARED_IMPORTS, FormsModule],
  templateUrl: './paiement-facture.component.html',
  styleUrl: './paiement-facture.component.scss',
})
export class PaiementFactureComponent implements OnInit {
  formData: FormDataFacture = this.getEmptyFormData();
  hasCache = false;

  // Utilisateur connecte
  userConnecte: string = '';
  datePreparation: string = '';

  // Signataires - Fonctions
  readonly preparePar = 'DAF';
  readonly verifieParTechnique = 'DIRECTEUR TECHNIQUE';
  readonly verifieParControle = 'Contrôle de Gestion';
  readonly approuveParDGA = 'DGA';
  readonly approuveParDG = 'DG';

  constructor(private publicService: PublicServiceService) {}

  ngOnInit(): void {
    this.loadFromCache();
    this.loadUserConnecte();
    this.setDatePreparation();
  }

  /**
   * Charger les infos de l'utilisateur connecte
   */
  private loadUserConnecte(): void {
    this.publicService.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        const user = res.data;
        if (user) {
          this.userConnecte = user.name || user.nom || 'N/A';
        }
      },
      error: () => {
        this.userConnecte = 'N/A';
      },
    });
  }

  /**
   * Definir la date de preparation a aujourd'hui
   */
  private setDatePreparation(): void {
    const today = new Date();
    this.datePreparation = today.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  /**
   * Retourne un formulaire vide
   */
  private getEmptyFormData(): FormDataFacture {
    return {
      payeA: '',
      dateTransaction: '',
      noTransaction: '',
      montant: '',
      noCheque: '',
      description: '',
    };
  }

  /**
   * Charger les donnees depuis le cache
   */
  loadFromCache(): void {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        this.formData = JSON.parse(cached);
        this.hasCache = true;
      }
    } catch (e) {
      console.error('Erreur chargement cache:', e);
    }
  }

  /**
   * Sauvegarder dans le cache
   */
  saveToCache(): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(this.formData));
      this.hasCache = true;
    } catch (e) {
      console.error('Erreur sauvegarde cache:', e);
    }
  }

  /**
   * Nouvelle facture - vider le cache et reinitialiser
   */
  nouvelleFacture(): void {
    localStorage.removeItem(CACHE_KEY);
    this.formData = this.getEmptyFormData();
    this.hasCache = false;
  }

  /**
   * Formater une date pour l'affichage
   */
  formatDateDisplay(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  }

  /**
   * Formater le montant
   */
  formatMontant(montant: string): string {
    if (!montant) return '';
    const num = parseFloat(montant.replace(/[^\d.-]/g, ''));
    if (isNaN(num)) return montant;
    return new Intl.NumberFormat('fr-FR').format(num);
  }

  /**
   * Imprimer la fiche
   */
  imprimer(): void {
    printJS({
      printable: 'paiement-facture-content',
      type: 'html',
      scanStyles: false,
      style: this.getPrintStyles(),
    });
  }

  /**
   * Styles d'impression optimises pour A4
   */
  private getPrintStyles(): string {
    return `
      @page {
        size: A4 portrait;
        margin: 0;
      }
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      html, body {
        width: 210mm;
        height: 297mm;
        margin: 0;
        padding: 0;
      }
      body {
        font-family: 'Segoe UI', 'Roboto', Arial, sans-serif;
        font-size: 11px;
        color: #1E293B;
        background: white;
      }
      .fiche-wrapper {
        width: 210mm;
        height: 297mm;
        padding: 0;
        margin: 0;
        background: white;
      }
      .fiche-card {
        width: 100%;
        height: 100%;
        min-height: 297mm;
        background: white;
        border: none;
        display: flex;
        flex-direction: column;
        padding: 8mm;
      }

      /* HEADER */
      .fiche-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 10px 16px;
        border-bottom: 2px solid #22c55e;
        background: linear-gradient(135deg, white 70%, #f0fdf4 100%);
        margin-bottom: 8px;
      }
      .logo-text {
        font-size: 20px;
        font-weight: 900;
      }
      .logo-center {
        flex: 1;
        display: flex;
        justify-content: center;
        align-items: center;
      }
      .header-logo {
        height: 48px;
        width: auto;
        object-fit: contain;
      }
      .logo-bete { color: #1A2B4A; }
      .logo-com { color: #1A2B4A; }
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
        background: #1A2B4A;
        border-radius: 1px;
      }
      .logo-signal span:nth-child(1) { height: 5px; }
      .logo-signal span:nth-child(2) { height: 8px; }
      .logo-signal span:nth-child(3) { height: 11px; }
      .fiche-title-zone { text-align: right; }
      .fiche-title {
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 1.5px;
        color: #15803d;
        margin: 0 0 3px;
        text-transform: uppercase;
      }
      .title-underline {
        height: 2px;
        background: linear-gradient(90deg, #22c55e, #15803d);
        width: 60%;
        margin-left: auto;
      }

      /* BODY */
      .fiche-body {
        flex: 1;
        padding: 8px 20px;
        display: flex;
        flex-direction: column;
      }

      /* BANDEAU D'AUTHENTICITÉ (lignes argent transparentes) */
      .authenticity-band {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 10px 0 14px;
        padding: 12px 18px;
        min-height: 46px;
        overflow: hidden;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .authenticity-band .auth-lines {
        position: absolute;
        left: 0; right: 0; top: 0; bottom: 0;
        width: 100%;
        height: 100%;
      }
      .authenticity-band .auth-label {
        position: relative;
        z-index: 1;
        display: inline-flex;
        align-items: center;
        gap: 12px;
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 3px;
        text-transform: uppercase;
        color: #64748b;
        background: rgba(255, 255, 255, 0.6);
        padding: 3px 14px;
      }
      .authenticity-band .auth-mark {
        color: #94a3b8;
        font-size: 7px;
        letter-spacing: 0;
      }

      /* SECTION TITLE */
      .section-title {
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 1.3px;
        text-transform: uppercase;
        color: #15803d;
        margin: 0 0 12px;
        padding-bottom: 5px;
        border-bottom: 2px solid #22c55e;
      }

      /* PAYMENT INFO SECTION */
      .payment-info-section {
        background: #F1F5F9 !important;
        border-radius: 6px;
        padding: 18px 24px;
        margin-bottom: 16px;
        border-left: 4px solid #22c55e;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      /* INFO LINE */
      .info-line {
        display: flex;
        align-items: baseline;
        margin-bottom: 16px;
        gap: 12px;
      }
      .info-line:last-child { margin-bottom: 0; }
      .info-line.double {
        display: flex;
        gap: 28px;
      }
      .info-line-group {
        display: flex;
        align-items: baseline;
        flex: 1;
        gap: 10px;
      }
      .info-line-label {
        font-size: 12px;
        font-weight: 700;
        color: #1A2B4A;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        white-space: nowrap;
      }
      .info-line-value-display {
        font-size: 13px;
        font-weight: 600;
        color: #1565C0;
        flex: 1;
        border-bottom: 1px solid #64748B;
        min-height: 20px;
        padding: 3px 5px;
      }
      .info-line-value-display.montant {
        font-size: 15px;
        font-weight: 800;
        color: #1565C0;
      }
      .info-line-dots {
        flex: 1;
        border-bottom: 1px dotted #64748B;
        min-width: 60px;
        height: 18px;
      }
      .info-line-dots.short {
        min-width: 80px;
        max-width: 120px;
      }
      .info-line-suffix {
        font-size: 14px;
        font-weight: 800;
        color: #15803d;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .info-line-dots-before {
        flex: 0 0 auto;
        min-width: 35px;
        max-width: 70px;
        border-bottom: 1px dotted #64748B;
        height: 16px;
      }
      .info-line-dots-after {
        flex: 1;
        min-width: 50px;
        border-bottom: 1px dotted #64748B;
        height: 16px;
      }
      .info-line-group .info-line-dots-before.short {
        min-width: 18px;
        max-width: 35px;
      }
      .info-line-group .info-line-dots-after.short {
        min-width: 25px;
        max-width: 60px;
      }

      /* DIVIDER */
      .section-divider {
        height: 1.5px;
        background: linear-gradient(90deg, #22c55e 0%, #CBD5E1 50%, transparent 100%);
        margin: 10px 0;
      }

      /* SIGNATAIRES SECTION */
      .signataires-section {
        margin-bottom: 10px;
        flex: 1;
      }

      /* SIGNATURE LINE */
      .signature-line {
        display: flex;
        align-items: center;
        padding: 8px 12px;
        margin-bottom: 6px;
        background: white;
        border: 1px solid #CBD5E1;
        border-radius: 4px;
        border-left: 3px solid #22c55e;
        gap: 8px;
      }
      .signature-line:last-child { margin-bottom: 0; }
      .signature-line:nth-child(even) {
        background: #F1F5F9 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .signature-role {
        display: flex;
        align-items: baseline;
        gap: 6px;
        min-width: 180px;
      }
      .role-label {
        font-size: 9px;
        font-weight: 700;
        color: #15803d;
        text-transform: uppercase;
        letter-spacing: 0.3px;
      }
      .signature-dots-before {
        min-width: 15px;
        max-width: 30px;
        border-bottom: 1px dotted #64748B;
        height: 10px;
      }
      .role-name {
        font-size: 10px;
        font-weight: 800;
        color: #1A2B4A;
        text-transform: uppercase;
      }
      .signature-value {
        font-size: 12px;
        font-weight: 600;
        color: #1565C0;
        border-bottom: 1px solid #64748B;
        min-width: 80px;
        padding: 2px 4px;
      }
      .signature-dots {
        flex: 1;
        border-bottom: 1px dotted #64748B;
        min-width: 40px;
        height: 14px;
      }
      .signature-date {
        display: flex;
        align-items: baseline;
        gap: 6px;
        min-width: 130px;
      }
      .date-label {
        font-size: 9px;
        font-weight: 600;
        color: #64748B;
        text-transform: uppercase;
      }
      .date-value {
        font-size: 11px;
        font-weight: 600;
        color: #1565C0;
        border-bottom: 1px solid #64748B;
        min-width: 70px;
        padding: 2px 4px;
      }
      .date-dots {
        flex: 1;
        border-bottom: 1px dotted #64748B;
        min-width: 60px;
        height: 14px;
      }
      .signature-zone-inline {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        min-width: 85px;
      }
      .sig-label {
        font-size: 7px;
        font-weight: 600;
        color: #64748B;
        text-transform: uppercase;
        letter-spacing: 0.3px;
      }
      .sig-box {
        width: 75px;
        height: 30px;
        border: 1px dashed #CBD5E1;
        border-radius: 3px;
        background: white;
      }

      /* BENEFICIAIRE FINAL SECTION */
      .beneficiaire-final-section {
        background: linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, rgba(34, 197, 94, 0.05) 100%) !important;
        border-radius: 5px;
        padding: 10px 16px;
        border: 2px solid rgba(34, 197, 94, 0.3);
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .beneficiaire-line {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      .benef-name-zone {
        display: flex;
        align-items: baseline;
        gap: 6px;
        flex: 1;
        min-width: 220px;
      }
      .benef-label {
        font-size: 9px;
        font-weight: 800;
        color: #15803d;
        text-transform: uppercase;
        letter-spacing: 0.3px;
        white-space: nowrap;
      }
      .benef-dots-before {
        min-width: 18px;
        max-width: 40px;
        border-bottom: 1px dotted #64748B;
        height: 10px;
      }
      .benef-value {
        font-size: 10px;
        font-weight: 600;
        color: #1565C0;
        border-bottom: 1px solid #64748B;
        min-width: 90px;
        flex: 0 1 auto;
        padding: 1px 3px;
      }
      .benef-dots-after {
        flex: 1;
        min-width: 40px;
        border-bottom: 1px dotted #64748B;
        height: 10px;
      }
      .benef-dots {
        flex: 1;
        border-bottom: 1px dotted #64748B;
        min-width: 80px;
        height: 12px;
      }
      .benef-date-zone {
        display: flex;
        align-items: baseline;
        gap: 3px;
        min-width: 90px;
      }
      .benef-signature-zone {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
      }
      .benef-signature-zone .sig-box {
        width: 90px;
        height: 32px;
      }
      .benef-signature-zone .sig-box.large {
        width: 95px;
        height: 34px;
      }

      /* FOOTER */
      .fiche-footer {
        background: #1A2B4A !important;
        padding: 10px 18px;
        text-align: center;
        margin-top: auto;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .fiche-footer p {
        font-size: 8px;
        line-height: 1.5;
        color: rgba(255,255,255,0.7);
        margin: 0;
        letter-spacing: 0.4px;
      }

      /* HIDE */
      .no-print, .page-header, .form-panel, mat-icon, .no-print-form > .form-panel {
        display: none !important;
      }
      .content-layout {
        display: block !important;
      }
      .preview-panel {
        width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
      }
    `;
  }
}
