import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import printJS from 'print-js';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { RejectDialogComponent } from '../reject-dialog/reject-dialog.component';
import { EditAchatDialogComponent } from '../edit-achat-dialog/edit-achat-dialog.component';

@Component({
  selector: 'app-view-detail-demande',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './view-detail-demande.component.html',
  styleUrl: './view-detail-demande.component.scss',
})
export class ViewDetailDemandeComponent implements OnInit {
  dateAujourdhui = new Date();
  FactureContent: any[] = [];
  originalPrices: Map<number, number> = new Map();
  hasChanges = false;
  canEdit = false;

  // File viewer
  viewingFile: any = null;
  viewingFileUrl: SafeResourceUrl | null = null;
  iframeError = false;

  // Actions
  currentUser: any = null;
  isProcessing = false;
  processingAction = '';
  userLoaded = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private service: PublicServiceService,
    private dialogRef: MatDialogRef<ViewDetailDemandeComponent>,
    private sanitizer: DomSanitizer,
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
    // Cas 1 : motif directement sur la demande (backend peut l'exposer au niveau racine)
    if (this.data?.motif && (this.data?.etat === 'rejeter' || this.data?.status === 'rejeter')) {
      return {
        motif: this.data.motif,
        service: this.data?.currentService?.libelle || '',
        user: this.data?.currentService?.user?.name || '',
        date: this.data?.currentService?.action_date || this.data?.updated_at || '',
      };
    }
    // Cas 2 : motif sur le currentService
    if (this.data?.currentService?.motif && this.data?.currentService?.status === 'rejeter') {
      return {
        motif: this.data.currentService.motif,
        service: this.data.currentService.libelle || '',
        user: this.data.currentService.user?.name || '',
        date: this.data.currentService.action_date || '',
      };
    }
    // Cas 3 : chercher dans les evolutions la plus récente rejetée
    const evolutions: any[] = Array.isArray(this.data?.evolutions) ? this.data.evolutions : [];
    const rejected = evolutions.filter((e) => e?.status === 'rejeter');
    if (rejected.length) {
      // Prendre la plus récente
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

  // Vérifier si l'utilisateur est admin
  isAdmin(): boolean {
    const role = this.currentUser?.role?.toLowerCase();
    return role === 'admin' || role === 'super_admin';
  }

  // Vérifier si l'utilisateur est du service ACHAT
  isServiceAchat(): boolean {
    if (!this.currentUser?.services) return false;
    return this.currentUser.services.some(
      (srv: any) => this.normalizeServiceName(srv.libelle) === 'ACHAT'
    );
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

  // Peut modifier (service ACHAT seulement)
  canEditDemande(): boolean {
    if (!this.userLoaded) return false;
    return (
      this.isServiceAchat() &&
      this.data.status === 'soumis' &&
      this.data.type_demande === 'ACHAT' &&
      this.canValidate()
    );
  }

  // Peut envoyer
  canSend(): boolean {
    if (!this.userLoaded) return false;
    const status = (this.getLastStatus() || '').toString().trim().toLowerCase();
    return this.isCurrentServiceMine() && (status === 'accepter' || status === 'accepté' || status === 'accepte');
  }

  ngOnInit(): void {
    console.log('Données reçues:', this.data);
    this.checkEditPermission();

    if (this.data.details && this.data.details.length > 0) {
      // Dédupliquer les détails par ID pour éviter les doublons
      this.FactureContent = this.deduplicateDetails(this.data.details);
      this.saveOriginalPrices();
    } else {
      this.loadDetails();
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
        const key = `${item.designation}-${item.nombre}-${item.unite}`;
        if (!seen.has(key as any)) {
          seen.set(key as any, item);
        }
      }
    });
    return Array.from(seen.values());
  }

  /**
   * Vérifier si l'utilisateur peut modifier les prix
   */
  private checkEditPermission(): void {
    const userRole = localStorage.getItem('user_role');
    const userService = localStorage.getItem('user_service');

    this.canEdit =
      userRole === 'admin' ||
      userService === 'service_achat' ||
      userRole === 'service_achat';

    console.log('Permission édition:', this.canEdit);
  }

  /**
   * Charger les détails depuis l'API
   */
  private loadDetails(): void {
    if (!this.data.id) {
      this.toastr.error('ID de demande manquant');
      return;
    }

    this.service.getInURL('portail', 'init-demandes', this.data.id).subscribe({
      next: (res: any) => {
        if (res.status === 1 && res.data) {
          // Dédupliquer les détails pour éviter les doublons
          this.FactureContent = this.deduplicateDetails(res.data.details || []);
          if (res.data.files) {
            this.data.files = res.data.files;
          }
          this.saveOriginalPrices();
        } else {
          this.toastr.error('Aucun détail trouvé');
        }
      },
      error: (err) => {
        console.error('Erreur chargement:', err);
        this.toastr.error('Impossible de charger les détails');
      },
    });
  }

  /**
   * Sauvegarder les prix originaux
   */
  private saveOriginalPrices(): void {
    this.originalPrices.clear();
    this.FactureContent.forEach((item) => {
      if (item.id) {
        this.originalPrices.set(item.id, parseFloat(item.unit_price || 0));
      }
    });
  }

  /**
   * Mise à jour du prix d'un article
   */
  updateItemPrice(item: any): void {
    this.hasChanges = this.FactureContent.some((i) => {
      const orig = this.originalPrices.get(i.id);
      const curr = parseFloat(i.unit_price || 0);
      return orig !== curr;
    });

    console.log('Prix modifié:', {
      original: this.originalPrices.get(item.id),
      nouveau: parseFloat(item.unit_price || 0),
      hasChanges: this.hasChanges,
    });
  }

  /**
   * Sauvegarder les modifications de prix
   */
  savePriceChanges(): void {
    const updatedItems = this.FactureContent.filter((item) => {
      const original = this.originalPrices.get(item.id);
      const current = parseFloat(item.unit_price || 0);
      return original !== current;
    }).map((item) => ({
      id: item.id,
      unit_price: parseFloat(item.unit_price || 0),
    }));

    if (updatedItems.length === 0) {
      this.toastr.info('Aucune modification à enregistrer');
      return;
    }

    const payload = {
      init_demande_id: this.data.id,
      details: this.FactureContent.map((item) => ({
        id: item.id || null,
        designation: item.designation,
        nombre: item.nombre,
        unite: item.unite || '',
        unit_price: parseFloat(item.unit_price || 0),
      })),
    };

    this.service.create('portail', 'detail-demandes', payload).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success('Prix mis à jour avec succès');
          this.saveOriginalPrices();
          this.hasChanges = false;
          this.dialogRef.close({ updated: true });
        } else {
          this.toastr.error(res.message || 'Erreur lors de la mise à jour');
        }
      },
      error: (err) => {
        console.error('Erreur update:', err);
        this.toastr.error(err?.error?.message || 'Impossible de mettre à jour');
      },
    });
  }

  /**
   * Calculs des montants
   */
  calculateSubtotal(): number {
    return this.FactureContent.reduce((sum, item) => {
      const prix = parseFloat(item.unit_price || 0);
      const qte = parseInt(item.nombre || 0, 10);
      return sum + prix * qte;
    }, 0);
  }

  calculateTVA(): number {
    const tva = parseFloat(this.data.tva || 0);
    return (this.calculateSubtotal() * tva) / 100;
  }

  calculateTotal(): number {
    return this.calculateSubtotal() + this.calculateTVA();
  }

  /**
   * Formater un nombre en GNF
   */
  fmt(n: number | string): string {
    const num = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('fr-FR').format(num || 0) + ' GNF';
  }

  /**
   * Obtenir l'icône selon le type de fichier
   */
  getFileIcon(type: string): string {
    if (!type) return 'insert_drive_file';

    const t = type.toLowerCase();
    if (t.includes('pdf')) return 'picture_as_pdf';
    if (t.includes('word') || t.includes('document')) return 'description';
    if (
      t.includes('image') ||
      t.includes('jpg') ||
      t.includes('png') ||
      t.includes('jpeg')
    )
      return 'image';
    if (t.includes('excel') || t.includes('spreadsheet') || t.includes('xls'))
      return 'table_chart';

    return 'insert_drive_file';
  }

  /**
   * Formater la taille d'un fichier
   */
  formatFileSize(bytes: number | string): string {
    const b = typeof bytes === 'string' ? parseInt(bytes, 10) : bytes;

    if (!b || b === 0) return '0 B';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(1) + ' MB';
  }

  /**
   * Ouvrir un fichier dans le viewer
   */
  viewFile(file: any): void {
    this.viewingFile = file;
    this.iframeError = false; // Reset l'erreur

    let fileUrl = file.path || file.url || '';

    console.log('Ouverture fichier:', {
      name: file.file_name || file.original_name,
      type: file.mime_type || file.file_type,
      path: fileUrl,
    });

    // Pour les PDFs, on va détecter si l'iframe est bloquée
    if (
      fileUrl &&
      (file.mime_type?.includes('pdf') || file.file_type?.includes('pdf'))
    ) {
      // Tester si l'URL est accessible en iframe
      this.testIframeAccess(fileUrl);
    }

    this.viewingFileUrl =
      this.sanitizer.bypassSecurityTrustResourceUrl(fileUrl);
  }

  /**
   * Tester si l'URL peut être chargée dans une iframe
   */
  private testIframeAccess(url: string): void {
    // On va utiliser un timeout pour détecter si l'iframe se charge
    setTimeout(() => {
      // Si après 2 secondes l'iframe n'a pas chargé, on suppose qu'elle est bloquée
      // Note: Cette méthode n'est pas parfaite mais fonctionne dans la plupart des cas
      const iframe = document.querySelector('.file-frame') as HTMLIFrameElement;
      if (iframe) {
        try {
          // Tentative d'accès au contenu de l'iframe
          const iframeDoc =
            iframe.contentDocument || iframe.contentWindow?.document;
          if (!iframeDoc || iframeDoc.body?.innerHTML === '') {
            this.iframeError = true;
          }
        } catch (e) {
          // Si on ne peut pas accéder au contenu, c'est probablement bloqué
          console.warn('Iframe bloquée par X-Frame-Options:', e);
          this.iframeError = true;
        }
      }
    }, 2000);
  }

  /**
   * Gérer l'erreur de chargement iframe
   */
  handleIframeError(): void {
    console.warn('Erreur chargement iframe - Affichage du fallback');
    this.iframeError = true;
    this.toastr.warning(
      'Impossible d\'afficher le fichier en iframe. Utilisez "Ouvrir" ou "Télécharger".',
      'Affichage limité'
    );
  }

  /**
   * Gérer l'erreur de chargement d'image
   */
  handleImageError(event: any): void {
    console.error('Erreur chargement image:', event);
    this.toastr.error("Impossible de charger l'image");
    event.target.style.display = 'none';
  }

  /**
   * Fermer le viewer de fichier
   */
  closeViewer(): void {
    this.viewingFile = null;
    this.viewingFileUrl = null;
    this.iframeError = false;
  }

  /**
   * Imprimer la facture avec tous les styles
   */
  imprimerProforma(): void {
    printJS({
      printable: 'proforma-section',
      type: 'html',
      scanStyles: false,
      style: `
        @page {
          size: A4;
          margin: 0;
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
          font-family: Arial, Helvetica, sans-serif;
          font-size: 12px;
          line-height: 1.4;
          color: #333;
          background: #fff;
        }
        .bon-commande {
          width: 100%;
          padding: 20px 25px;
          background: #fff;
        }
        .watermark {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%) rotate(-45deg);
          font-size: 80px;
          font-weight: bold;
          color: rgba(0, 0, 0, 0.03);
          z-index: -1;
          white-space: nowrap;
        }

        /* === HEADER === */
        .header-row {
          display: table;
          width: 100%;
          margin-bottom: 20px;
          padding: 15px;
          background: #f8f9fa;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
        }
        .company-block {
          display: table-cell;
          width: 60%;
          vertical-align: top;
        }
        .company-block > div {
          display: table;
          width: 100%;
        }
        .logo {
          display: table-cell;
          width: 75px;
          vertical-align: top;
          padding-right: 12px;
        }
        .logo img,
        img.logo {
          width: 65px;
          height: 65px;
          object-fit: contain;
        }
        .company-details {
          display: table-cell;
          vertical-align: top;
        }
        .company-details h2 {
          font-size: 20px;
          font-weight: bold;
          color: #1a237e;
          margin-bottom: 3px;
        }
        .company-tagline {
          font-size: 10px;
          color: #666;
          font-style: italic;
          margin-bottom: 8px;
        }
        .company-contacts p {
          font-size: 10px;
          color: #555;
          margin: 3px 0;
        }
        .company-contacts mat-icon {
          display: none;
        }
        .rccm {
          font-size: 9px;
          color: #888;
          margin-top: 5px;
        }
        .order-block {
          display: table-cell;
          width: 40%;
          vertical-align: top;
          text-align: right;
        }
        .order-block h1 {
          font-size: 22px;
          font-weight: bold;
          color: #1a237e;
          margin-bottom: 10px;
        }
        .order-number {
          display: inline-block;
          font-size: 14px;
          font-weight: bold;
          color: #333;
          padding: 8px 15px;
          background: #fff;
          border: 2px solid #1a237e;
          border-radius: 5px;
          margin-bottom: 10px;
        }
        .order-meta {
          text-align: right;
        }
        .meta-item {
          font-size: 11px;
          margin: 4px 0;
          text-align: right;
        }
        .meta-item .label {
          color: #666;
          margin-right: 8px;
        }
        .meta-item .value {
          color: #333;
          font-weight: 600;
        }
        .meta-item .badge {
          display: inline-block;
          padding: 3px 12px;
          border-radius: 12px;
          font-size: 10px;
          font-weight: 600;
        }
        .badge-draft {
          background: #ff9800;
          color: #fff;
        }
        .badge-approved {
          background: #4caf50;
          color: #fff;
        }

        /* === INFO GRID === */
        .info-grid {
          display: table;
          width: 100%;
          margin-bottom: 20px;
          border-collapse: separate;
          border-spacing: 10px 0;
        }
        .info-card {
          display: table-cell;
          width: 33.33%;
          padding: 12px;
          background: #f5f5f5;
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          vertical-align: top;
        }
        .card-title {
          font-size: 10px;
          font-weight: 600;
          color: #1a237e;
          text-transform: uppercase;
          margin-bottom: 8px;
          padding-bottom: 6px;
          border-bottom: 2px solid #e3f2fd;
        }
        .card-title mat-icon {
          display: none;
        }
        .card-content strong {
          display: block;
          font-size: 12px;
          color: #333;
          margin-bottom: 3px;
        }
        .card-content p {
          font-size: 11px;
          color: #666;
          margin: 0;
        }
        .card-content mat-icon {
          display: none;
        }

        /* === TABLE === */
        .products-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 0;
          background: #fff;
        }
        .products-table thead {
          background: #1a237e;
        }
        .products-table th {
          padding: 12px 10px;
          text-align: left;
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          color: #fff;
        }
        .products-table th.col-num {
          width: 45px;
          text-align: center;
        }
        .products-table th.col-qty {
          width: 70px;
          text-align: center;
        }
        .products-table th.col-unit {
          width: 80px;
          text-align: center;
        }
        .products-table th.col-price {
          width: 120px;
          text-align: right;
        }
        .products-table th.col-total {
          width: 140px;
          text-align: right;
        }
        .products-table tbody tr {
          border-bottom: 1px solid #eee;
        }
        .products-table tbody tr:nth-child(even) {
          background: #fafafa;
        }
        .products-table td {
          padding: 12px 10px;
          font-size: 11px;
          color: #333;
        }
        .products-table td.col-num {
          text-align: center;
          font-weight: 600;
          color: #666;
        }
        .products-table td.col-qty {
          text-align: center;
          font-weight: 600;
        }
        .products-table td.col-unit {
          text-align: center;
          color: #666;
        }
        .products-table td.col-price {
          text-align: right;
        }
        .products-table td.col-total {
          text-align: right;
          font-weight: 700;
          color: #1a237e;
        }
        .products-table tfoot {
          background: #f5f5f5;
        }
        .products-table tfoot td {
          padding: 10px;
          font-size: 12px;
          font-weight: 600;
          border-top: 2px solid #ddd;
        }
        .row-subtotal td,
        .row-tva td {
          color: #666;
        }
        .row-total {
          background: #1a237e !important;
        }
        .row-total td {
          color: #fff !important;
          font-size: 14px !important;
          font-weight: bold !important;
          padding: 12px 10px !important;
        }
        .edit-price {
          border: none;
          background: transparent;
          text-align: right;
          font-size: 11px;
          width: 100%;
        }

        /* === HIDE FILES === */
        .files-section {
          display: none !important;
        }

        /* === VALIDATIONS TABLE === */
        .validations-section {
          margin-top: 25px;
          page-break-inside: avoid;
        }
        .section-title {
          font-size: 11px;
          font-weight: 600;
          color: #666;
          margin-bottom: 10px;
          padding-bottom: 6px;
          border-bottom: 1px dashed #ccc;
        }
        .section-title mat-icon {
          display: none;
        }
        .validations-table {
          width: 100%;
          border-collapse: collapse;
          background: #fff;
          border: 1px solid #ddd;
        }
        .validations-table thead {
          background: #f5f5f5;
        }
        .validations-table th {
          padding: 6px 8px;
          text-align: left;
          font-size: 8px;
          font-weight: 700;
          text-transform: uppercase;
          color: #1a237e;
          border-bottom: 2px solid #ddd;
        }
        .validations-table th.col-name {
          width: 28%;
        }
        .validations-table th.col-service {
          width: 22%;
        }
        .validations-table th.col-date {
          width: 22%;
          text-align: center;
        }
        .validations-table th.col-signature {
          width: 28%;
          text-align: center;
        }
        .validations-table td {
          padding: 5px 8px;
          font-size: 9px;
          border-bottom: 1px solid #eee;
          vertical-align: middle;
        }
        .validations-table td.col-date {
          text-align: center;
          font-size: 8px;
        }
        .validations-table td.col-signature {
          text-align: center;
        }
        .validator-info {
          display: block;
        }
        .validator-name {
          font-weight: 600;
          color: #333;
          font-size: 9px;
          display: block;
        }
        .validator-role {
          font-size: 8px;
          color: #888;
          font-style: italic;
          display: block;
        }
        .signature-box-cell {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 25px;
        }
        .signature-svg {
          width: 70px;
          height: 22px;
        }
        .signature-img {
          max-width: 65px;
          max-height: 25px;
          object-fit: contain;
        }
        .signature-line {
          width: 70%;
          height: 1px;
          background: #ccc;
          margin: 6px auto;
        }
        .signature-approved mat-icon,
        .signature-rejected mat-icon {
          display: none;
        }
        .signature-rejected::after {
          content: "✗";
          color: #d32f2f;
          font-size: 12px;
          font-weight: bold;
        }
        .row-approved {
          background: #f1f8e9;
        }
        .row-rejected {
          background: #ffebee;
        }
        .pending-row {
          background: #f9f9f9;
          color: #aaa;
        }

        /* === FOOTER === */
        .footer {
          margin-top: 30px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
          text-align: center;
        }
        .footer p {
          font-size: 11px;
          color: #888;
          font-style: italic;
          margin: 0;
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
   * Modifier la demande (ouvre le dialog d'édition)
   */
  modifierDemande(): void {
    if (!this.canEditDemande()) {
      this.toastr.warning('Cette demande ne peut pas être modifiée', 'Accès refusé');
      return;
    }

    this.dialog
      .open(EditAchatDialogComponent, {
        width: 'auto',
        maxWidth: '90vw',
        disableClose: true,
        data: { ...this.data, editMode: 'service_achat' },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.dialogRef.close({ updated: true, action: 'edited' });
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
    if (this.hasChanges) {
      const confirmClose = confirm(
        'Vous avez des modifications non sauvegardées. Voulez-vous vraiment fermer ?'
      );

      if (confirmClose) {
        this.dialogRef.close({ cancelled: true });
      }
    } else {
      this.dialogRef.close();
    }
  }
}
