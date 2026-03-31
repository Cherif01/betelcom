import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import printJS from 'print-js';

interface CongeData {
  id: number;
  employee: {
    id: number;
    code_employee: string;
    prenom: string;
    nom: string;
    email?: string;
    telephone?: string;
    photo?: string;
    fonction?: { libelle: string };
    departement?: { libelle: string };
  };
  type_holiday: string;
  date_debut: string;
  date_fin: string;
  jours: number;
  status_holiday: string;
  commentaire?: string;
  created_at?: string;
}

@Component({
  selector: 'app-print-conge-fiche',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './print-conge-fiche.component.html',
  styleUrl: './print-conge-fiche.component.scss',
})
export class PrintCongeFicheComponent implements OnInit {
  conge: CongeData;
  today = new Date();

  constructor(
    public dialogRef: MatDialogRef<PrintCongeFicheComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { conge: CongeData }
  ) {
    this.conge = data.conge;
  }

  ngOnInit(): void {}

  formatDate(date: string): string {
    if (!date) return '-';
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }

  getInitials(): string {
    const prenom = this.conge.employee.prenom || '';
    const nom = this.conge.employee.nom || '';
    return `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();
  }

  getTypeIcon(): string {
    const icons: { [key: string]: string } = {
      'Congé annuel': 'event',
      'Maladie': 'local_hospital',
      'Maternité': 'pregnant_woman',
      'Paternité': 'child_friendly',
      'Sans solde': 'money_off',
      'Exceptionnel': 'star',
      'Formation': 'school',
    };
    return icons[this.conge.type_holiday] || 'event';
  }

  print(): void {
    const printContent = document.getElementById('fiche-autorisation');
    if (printContent) {
      printJS({
        printable: 'fiche-autorisation',
        type: 'html',
        documentTitle: `Autorisation_Conge_${this.conge.employee.nom}_${this.conge.employee.prenom}`,
        style: this.getPrintStyles(),
        scanStyles: false,
      });
    }
  }

  getPrintStyles(): string {
    return `
      @page {
        size: A4 portrait;
        margin: 10mm 12mm;
      }

      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }

      body {
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 11px;
        color: #333;
        line-height: 1.4;
      }

      .fiche-container {
        width: 100%;
        max-width: 180mm;
        min-height: 267mm;
        max-height: 267mm;
        margin: 0 auto;
        padding: 8mm;
        background: white;
        position: relative;
        overflow: hidden;
      }

      /* Watermark */
      .watermark {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%) rotate(-30deg);
        font-size: 80px;
        font-weight: 900;
        color: rgba(76, 175, 80, 0.06);
        white-space: nowrap;
        pointer-events: none;
        z-index: 0;
        letter-spacing: 12px;
      }

      /* Company Header */
      .company-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        padding-bottom: 12px;
        border-bottom: 2px solid #035397;
        margin-bottom: 15px;
        position: relative;
        z-index: 1;
      }

      .company-brand {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .company-logo {
        width: 45px;
        height: 45px;
        background: #035397;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .company-logo span {
        font-size: 24px;
        font-weight: 800;
        color: white;
      }

      .company-name {
        font-size: 20px;
        font-weight: 800;
        color: #035397;
        letter-spacing: 1px;
        margin: 0;
      }

      .company-slogan {
        font-size: 9px;
        color: #666;
        font-style: italic;
        margin: 0;
      }

      .company-contacts {
        text-align: right;
        font-size: 9px;
        color: #555;
        line-height: 1.6;
      }

      .contact-item {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 4px;
        margin-bottom: 2px;
      }

      .contact-item mat-icon {
        display: none;
      }

      /* Document Title */
      .doc-title {
        text-align: center;
        margin-bottom: 15px;
        position: relative;
        z-index: 1;
      }

      .title-badge {
        display: inline-block;
        padding: 8px 20px;
        background: #035397;
        border-radius: 20px;
        margin-bottom: 8px;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .title-badge mat-icon {
        display: none;
      }

      .title-badge h2 {
        margin: 0;
        font-size: 13px;
        font-weight: 700;
        color: white;
        letter-spacing: 1.5px;
      }

      .doc-meta {
        font-size: 10px;
        color: #666;
      }

      .doc-meta .ref {
        font-weight: 600;
        color: #035397;
      }

      .doc-meta .separator {
        margin: 0 6px;
        color: #ccc;
      }

      /* Section Headers */
      .section-header {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 8px;
        padding-bottom: 5px;
        border-bottom: 1px solid #e0e0e0;
      }

      .section-header mat-icon {
        display: none;
      }

      .section-header h3 {
        margin: 0;
        font-size: 11px;
        font-weight: 600;
        color: #035397;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      /* Employee Section */
      .employee-section {
        margin-bottom: 15px;
        position: relative;
        z-index: 1;
      }

      .employee-card {
        display: flex;
        align-items: center;
        gap: 15px;
        padding: 12px;
        background: #f8f9fa;
        border-radius: 8px;
        border: 1px solid #e0e0e0;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .employee-avatar {
        width: 55px;
        height: 55px;
        border-radius: 50%;
        background: #035397;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .employee-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 50%;
      }

      .employee-avatar .initials {
        font-size: 20px;
        font-weight: 700;
        color: white;
      }

      .employee-name {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 700;
        color: #333;
      }

      .employee-info-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6px;
      }

      .info-item .label {
        display: block;
        font-size: 8px;
        color: #888;
        text-transform: uppercase;
        letter-spacing: 0.3px;
      }

      .info-item .value {
        font-size: 11px;
        font-weight: 600;
        color: #333;
      }

      /* Congé Section */
      .conge-section {
        margin-bottom: 15px;
        position: relative;
        z-index: 1;
      }

      .conge-type-badge {
        display: inline-block;
        padding: 6px 14px;
        background: #e3f2fd;
        border-radius: 15px;
        margin-bottom: 10px;
        font-size: 11px;
        font-weight: 600;
        color: #035397;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .conge-type-badge mat-icon {
        display: none;
      }

      /* Période */
      .periode-container {
        margin-bottom: 12px;
      }

      .periode-card {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 15px;
        padding: 12px;
        background: #f8f9fa;
        border-radius: 8px;
        border: 1px solid #e0e0e0;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .date-box {
        text-align: center;
        padding: 8px 15px;
        background: white;
        border-radius: 6px;
        border-left: 3px solid #035397;
      }

      .date-box.end {
        border-left-color: #4caf50;
      }

      .date-box .date-label {
        display: block;
        font-size: 8px;
        color: #888;
        text-transform: uppercase;
        margin-bottom: 3px;
      }

      .date-box .date-value {
        font-size: 12px;
        font-weight: 700;
        color: #333;
      }

      .arrow-container {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .arrow-line {
        width: 20px;
        height: 2px;
        background: #ccc;
      }

      .duree-circle {
        width: 50px;
        height: 50px;
        background: #035397;
        border-radius: 50%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .duree-number {
        font-size: 16px;
        font-weight: 800;
        color: white;
        line-height: 1;
      }

      .duree-text {
        font-size: 8px;
        color: rgba(255,255,255,0.9);
        text-transform: uppercase;
      }

      /* Motif */
      .motif-section {
        padding: 10px;
        background: #f8f9fa;
        border-radius: 5px;
        border-left: 3px solid #035397;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .motif-label {
        display: block;
        font-size: 9px;
        color: #666;
        text-transform: uppercase;
        margin-bottom: 4px;
      }

      .motif-text {
        margin: 0;
        font-size: 11px;
        color: #555;
        font-style: italic;
      }

      /* Decision */
      .decision-section {
        margin-bottom: 15px;
        position: relative;
        z-index: 1;
      }

      .decision-badge {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 12px 20px;
        background: #e8f5e9;
        border-radius: 8px;
        border: 2px solid #4caf50;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .decision-badge mat-icon {
        display: none;
      }

      .decision-badge .status {
        display: block;
        font-size: 14px;
        font-weight: 800;
        color: #2e7d32;
        letter-spacing: 1.5px;
      }

      .decision-badge .note {
        display: block;
        font-size: 10px;
        color: #555;
        margin-top: 3px;
      }

      /* Signatures */
      .signatures-section {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 15px;
        padding-top: 15px;
        border-top: 1px dashed #ccc;
        position: relative;
        z-index: 1;
      }

      .signature-block {
        flex: 1;
        text-align: center;
      }

      .signature-title {
        font-size: 9px;
        font-weight: 600;
        color: #666;
        text-transform: uppercase;
        margin: 0 0 35px;
      }

      .signature-space {
        height: 25px;
      }

      .signature-line {
        border-bottom: 1px solid #333;
        margin-bottom: 5px;
      }

      .signature-name {
        margin: 0;
        font-size: 10px;
        font-weight: 600;
        color: #333;
      }

      .signature-role {
        margin: 0;
        font-size: 9px;
        color: #888;
      }

      /* Cachet */
      .cachet-block {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 10px;
      }

      .cachet {
        width: 80px;
        height: 80px;
        border: 2px solid #035397;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        transform: rotate(-15deg);
        position: relative;
      }

      .cachet::before {
        content: '';
        position: absolute;
        inset: 3px;
        border: 1px solid #035397;
        border-radius: 50%;
      }

      .cachet-inner {
        text-align: center;
      }

      .cachet-top {
        display: block;
        font-size: 6px;
        font-weight: 700;
        color: #035397;
        letter-spacing: 0.5px;
      }

      .cachet-middle {
        display: block;
        font-size: 9px;
        font-weight: 900;
        color: #035397;
        margin: 3px 0;
      }

      .cachet-bottom {
        display: block;
        font-size: 5px;
        color: #035397;
      }

      /* Footer */
      .fiche-footer {
        margin-top: 20px;
        padding-top: 10px;
        text-align: center;
        position: relative;
        z-index: 1;
      }

      .footer-line {
        height: 1px;
        background: #ccc;
        margin-bottom: 8px;
      }

      .footer-text {
        margin: 0;
        font-size: 8px;
        color: #999;
      }

      .confidential {
        margin: 5px 0 0;
        font-size: 8px;
        font-weight: 700;
        color: #dc3545;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
    `;
  }

  close(): void {
    this.dialogRef.close();
  }
}
