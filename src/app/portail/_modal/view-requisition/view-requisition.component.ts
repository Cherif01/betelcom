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

  // Liste des factures séparées (une par demande)
  factures: any[] = [];
  isMultipleDemandes = false;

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

  // Motif du dernier rejet (cherche dans data.motif, currentService.motif ou dans les evolutions)
  get rejectionInfo(): { motif: string; service: string; user: string; date: string } | null {
    if (this.data?.motif && (this.data?.etat === 'rejeter' || this.data?.status === 'rejeter')) {
      return {
        motif: this.data.motif,
        service: this.data?.currentService?.libelle || '',
        user: this.data?.currentService?.user?.name || '',
        date: this.data?.currentService?.action_date || this.data?.updated_at || '',
      };
    }
    if (this.data?.currentService?.motif && this.data?.currentService?.status === 'rejeter') {
      return {
        motif: this.data.currentService.motif,
        service: this.data.currentService.libelle || '',
        user: this.data.currentService.user?.name || '',
        date: this.data.currentService.action_date || '',
      };
    }
    const evolutions: any[] = Array.isArray(this.data?.evolutions) ? this.data.evolutions : [];
    const rejected = evolutions.filter((e) => e?.status === 'rejeter');
    if (rejected.length) {
      const last = rejected.reduce((a, b) => {
        const da = new Date(a?.action_date || a?.created_at || 0).getTime();
        const db = new Date(b?.action_date || b?.created_at || 0).getTime();
        return db > da ? b : a;
      });
      if (last?.motif) {
        return {
          motif: last.motif,
          service: last?.service?.libelle || '',
          user: last?.user?.name || '',
          date: last?.action_date || last?.created_at || '',
        };
      }
    }
    return null;
  }

  // Normalise un libellé de service (uppercase, sans accents, trim, "SERVICE " retiré)
  private normalizeServiceName(label: any): string {
    return (label || '')
      .toString()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toUpperCase()
      .trim()
      .replace(/^SERVICE\s+/, '')
      .replace(/\s+/g, ' ');
  }

  // Vérifier si l'utilisateur est du service actuel
  // Correspond par ID OU par libellé normalisé (tolérant accents/casse/préfixe SERVICE)
  isCurrentServiceMine(): boolean {
    const services = this.currentUser?.services;
    const current = this.data?.currentService;
    if (!services || !current) return false;

    const currentId = current.id;
    const currentName = this.normalizeServiceName(current.libelle);

    return services.some((srv: any) => {
      if (currentId && srv.id === currentId) return true;
      const name = this.normalizeServiceName(srv.libelle);
      return !!name && name === currentName;
    });
  }

  // Obtenir le dernier statut
  getLastStatus(): string {
    return this.data.currentService?.status || '';
  }

  // Peut valider — accessible à tout acteur du process dont le service est le
  // service courant de la demande, tant que la demande n'a pas déjà été traitée.
  canValidate(): boolean {
    if (!this.userLoaded) return false;
    if (!this.isCurrentServiceMine()) return false;

    const status = this.getLastStatus().toString().trim().toLowerCase();
    const alreadyProcessed = [
      'accepter', 'accepte', 'accepté',
      'valider', 'valide', 'validé',
      'rejeter', 'rejete', 'rejeté',
      'paye', 'payé',
      'termine', 'terminé',
    ];
    return !alreadyProcessed.includes(status);
  }

  // Peut envoyer
  canSend(): boolean {
    if (!this.userLoaded) return false;
    const status = (this.getLastStatus() || '').toString().trim().toLowerCase();
    return this.isCurrentServiceMine() && (status === 'accepter' || status === 'accepté' || status === 'accepte');
  }

  ngOnInit(): void {
    console.log('Données reçues:', this.data);

    // Cas 1: Données directes avec details (demande individuelle)
    if (this.data.details && Array.isArray(this.data.details) && this.data.details.length > 0) {
      this.isMultipleDemandes = false;
      this.FactureContent = this.deduplicateDetails(this.data.details);
      this.factures = [this.buildFacture(this.data, this.FactureContent)];
      console.log('Cas 1 - Details directs:', this.FactureContent);
    }
    // Cas 2: Paiement avec plusieurs demandes (demandes array)
    else if (this.data.demandes && Array.isArray(this.data.demandes) && this.data.demandes.length > 0) {
      this.isMultipleDemandes = this.data.demandes.length > 1;
      this.buildSeparateFactures();
      console.log('Cas 2 - Factures séparées:', this.factures);
    }
    // Cas 3: Paiement avec lignes directes (structure alternative)
    else if (this.data.lignes && Array.isArray(this.data.lignes) && this.data.lignes.length > 0) {
      this.isMultipleDemandes = false;
      this.FactureContent = this.deduplicateDetails(this.data.lignes.map((ligne: any) => ({
        designation: ligne.description || ligne.designation || ligne.libelle || 'Article',
        nombre: ligne.quantite || ligne.nombre || 1,
        prix_unitaire: ligne.montant || ligne.prix_unitaire || ligne.unit_price || 0,
        ...ligne
      })));
      this.factures = [this.buildFacture(this.data, this.FactureContent)];
      console.log('Cas 3 - Lignes directes:', this.FactureContent);
    }
    // Cas 4: Aucune donnée - afficher message
    else {
      console.warn('Aucun détail trouvé dans les données:', this.data);
      this.FactureContent = [];
      this.factures = [];
    }
  }

  /**
   * Construire une facture avec les données de base
   */
  private buildFacture(demande: any, details: any[]): any {
    const total = details.reduce((sum, item) => {
      return sum + parseFloat(item.prix_unitaire || item.montant || item.unit_price || 0);
    }, 0);

    return {
      reference: demande.reference || 'REQ-' + (demande.id || '000'),
      description: demande.description || demande.objet || 'Réquisition',
      createdBy: demande.createdBy,
      created_at: demande.created_at,
      status: demande.status,
      evolutions: demande.evolutions || [],
      details: details,
      total: total,
      totalBrut: demande.total_brut || demande.montant_total || total
    };
  }

  /**
   * Construire des factures séparées pour chaque demande
   */
  private buildSeparateFactures(): void {
    this.factures = [];
    const allDetails: any[] = [];

    this.data.demandes.forEach((item: any, index: number) => {
      const demande = item.demande || item;
      let details: any[] = [];

      // Extraire les détails de cette demande
      if (demande.details && Array.isArray(demande.details)) {
        details = demande.details.map((detail: any) => ({
          designation: detail.designation || detail.libelle || detail.description || 'Article',
          nombre: detail.nombre || detail.quantite || detail.quantity || 1,
          prix_unitaire: detail.prix_unitaire || detail.montant || detail.unit_price || detail.amount || 0,
          ...detail
        }));
      } else if (demande.lignes && Array.isArray(demande.lignes)) {
        details = demande.lignes.map((ligne: any) => ({
          designation: ligne.designation || ligne.libelle || ligne.description || 'Article',
          nombre: ligne.nombre || ligne.quantite || ligne.quantity || 1,
          prix_unitaire: ligne.prix_unitaire || ligne.montant || ligne.unit_price || ligne.amount || 0,
          ...ligne
        }));
      } else {
        // Si pas de détails, créer une ligne avec les infos de la demande
        details = [{
          designation: demande.description || demande.objet || 'Réquisition',
          nombre: 1,
          prix_unitaire: demande.total_brut || demande.montant_total || demande.montant || item.montant || 0
        }];
      }

      // Construire la facture pour cette demande
      this.factures.push(this.buildFacture(demande, this.deduplicateDetails(details)));

      // Ajouter aussi aux détails globaux
      allDetails.push(...details);
    });

    // Stocker tous les détails combinés pour le calcul du total global
    this.FactureContent = this.deduplicateDetails(allDetails);
  }

  /**
   * Extraire les détails de toutes les demandes d'un paiement
   */
  private extractDetailsFromDemandes(): void {
    const allDetails: any[] = [];

    this.data.demandes.forEach((item: any) => {
      console.log('Processing demande item:', item);

      // Gérer plusieurs structures possibles
      const demande = item.demande || item;

      // Structure 1: demande.details
      if (demande.details && Array.isArray(demande.details)) {
        demande.details.forEach((detail: any) => {
          allDetails.push({
            designation: detail.designation || detail.libelle || detail.description || 'Article',
            nombre: detail.nombre || detail.quantite || detail.quantity || 1,
            prix_unitaire: detail.prix_unitaire || detail.montant || detail.unit_price || detail.amount || 0,
            ...detail,
            _demandeRef: demande.reference || demande.id,
            _demandeDescription: demande.description
          });
        });
      }
      // Structure 2: demande.lignes
      else if (demande.lignes && Array.isArray(demande.lignes)) {
        demande.lignes.forEach((ligne: any) => {
          allDetails.push({
            designation: ligne.designation || ligne.libelle || ligne.description || 'Article',
            nombre: ligne.nombre || ligne.quantite || ligne.quantity || 1,
            prix_unitaire: ligne.prix_unitaire || ligne.montant || ligne.unit_price || ligne.amount || 0,
            ...ligne,
            _demandeRef: demande.reference || demande.id,
            _demandeDescription: demande.description
          });
        });
      }
      // Structure 3: l'item lui-même contient les infos d'article (pas de sous-détails)
      else if (demande.designation || demande.libelle || demande.description) {
        allDetails.push({
          designation: demande.designation || demande.libelle || demande.description || 'Article',
          nombre: demande.nombre || demande.quantite || demande.quantity || 1,
          prix_unitaire: demande.prix_unitaire || demande.montant || demande.unit_price || demande.amount || demande.total_brut || 0,
          ...demande,
          _demandeRef: demande.reference || demande.id
        });
      }
      // Structure 4: item a un montant direct (paiement groupé sans détails)
      else if (item.montant || item.total_brut) {
        allDetails.push({
          designation: item.description || item.objet || demande.description || demande.objet || 'Réquisition',
          nombre: 1,
          prix_unitaire: item.montant || item.total_brut || demande.montant || demande.total_brut || 0,
          _demandeRef: item.reference || demande.reference || item.id || demande.id
        });
      }
    });

    this.FactureContent = this.deduplicateDetails(allDetails);
    console.log('Détails extraits des demandes:', this.FactureContent);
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
   * Calculer le total d'une facture
   */
  calculateFactureTotal(facture: any): number {
    if (!facture.details || !Array.isArray(facture.details)) return 0;
    return facture.details.reduce((sum: number, item: any) => {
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
