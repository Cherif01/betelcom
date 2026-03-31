import { Component, Inject, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { trigger, transition, style, animate } from '@angular/animations';
import { FormatNumberDirective } from '../../directives/format-number.directive';
import { ConfirmActionDialogComponent } from '../../../portail/_modal/confirm-action-dialog/confirm-action-dialog.component';
import printJS from 'print-js';

interface BulletinLine {
  id?: number;
  pay_slip_id?: number;
  libelle: string;
  description?: string;
  nature: number; // 0 = deduction, 1 = gains
  montant: number;
  isCustom?: boolean;
  saving?: boolean;
}

interface PrimeOption {
  id: number;
  libelle: string;
  montant: number;
  checked: boolean;
  type: 'encaissement' | 'decaissement';
  bulletinLineId?: number; // ID de la ligne sauvegardée
  saving?: boolean;
}

@Component({
  selector: 'app-paiement-form',
  standalone: true,
  imports: [SHARED_IMPORTS, FormatNumberDirective],
  templateUrl: './paiement-form.component.html',
  styleUrl: './paiement-form.component.scss',
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(-8px)' }),
        animate('200ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ]),
      transition(':leave', [
        animate('150ms ease-in', style({ opacity: 0, transform: 'translateY(-8px)' }))
      ])
    ])
  ]
})
export class PaiementFormComponent implements OnInit {
  // Formulaires
  itemForm: FormGroup;

  // États
  loading = false;
  loadingPrimes = true;
  loadingBulletin = true;
  savingBulletin = false;
  activeTab: 'edit' | 'preview' = 'edit';
  readOnly = false; // Mode lecture seule (aperçu uniquement)

  // Options de paiement
  typesPaiement = [
    { value: 'cash', label: 'Espèces', icon: 'payments' },
    { value: 'virement', label: 'Virement bancaire', icon: 'account_balance' },
    { value: 'cheque', label: 'Chèque', icon: 'receipt' },
    { value: 'mobile', label: 'Mobile Money', icon: 'phone_android' }
  ];

  // Rubriques de paie (prédéfinies)
  primesOptions: PrimeOption[] = [];

  // Lignes du bulletin (chargées depuis l'API)
  bulletinLines: BulletinLine[] = [];

  // Éléments personnalisés ajoutés
  customEncaissements: BulletinLine[] = [];
  customDecaissements: BulletinLine[] = [];

  // Salaire de base
  salaireBase: BulletinLine & { checked: boolean } = {
    libelle: 'Salaire de base',
    description: 'Salaire mensuel de base',
    nature: 1, // 1 = gains
    montant: 0,
    checked: false
  };

  // Infos entreprise
  entreprise = {
    nom: 'BETELCOM',
    adresse: 'Immeuble Business Center, Conakry, Guinée',
    telephone: '+224 620 11 22 33',
    email: 'contact@betelcom.com',
    nif: 'NIF: 123456789',
    rccm: 'RCCM: GC-KAL-2020-B-12345'
  };

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<PaiementFormComponent>,
    private dialog: MatDialog,
    private api: PublicServiceService,
    private toastr: ToastrService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.itemForm = this.fb.group({
      libelle: ['', Validators.required],
      description: [''],
      montant: [null, [Validators.required, Validators.min(1)]],
      type: ['encaissement', Validators.required]
    });
  }

  ngOnInit(): void {
    // Vérifier si mode lecture seule
    this.readOnly = this.data.readOnly === true;

    // En mode lecture seule, afficher directement l'aperçu
    if (this.readOnly) {
      this.activeTab = 'preview';
    }

    this.loadPrimesOptions();
    this.loadBulletinData();
  }

  // Charger les rubriques de paie prédéfinies (statiques pour l'instant)
  loadPrimesOptions(): void {
    this.loadingPrimes = true;
    // Primes prédéfinies statiques
    this.primesOptions = [
      { id: 1, libelle: 'Prime de transport', montant: 0, checked: false, type: 'encaissement', saving: false },
      { id: 2, libelle: 'Prime de risque', montant: 0, checked: false, type: 'encaissement', saving: false },
      { id: 3, libelle: 'Indemnité logement', montant: 0, checked: false, type: 'encaissement', saving: false },
      { id: 4, libelle: 'Prime de performance', montant: 0, checked: false, type: 'encaissement', saving: false },
      { id: 5, libelle: 'Retenue CNSS', montant: 0, checked: false, type: 'decaissement', saving: false },
      { id: 6, libelle: 'Retenue fiscale (ITS)', montant: 0, checked: false, type: 'decaissement', saving: false },
      { id: 7, libelle: 'Avance sur salaire', montant: 0, checked: false, type: 'decaissement', saving: false }
    ];
    this.loadingPrimes = false;
  }

  // Charger les données du bulletin depuis l'objet reçu
  loadBulletinData(): void {
    this.loadingBulletin = true;

    // Récupérer le salaire de base depuis le contrat
    const salaireBaseFromContrat = this.data.contrat?.salaire_base ||
                                    this.data.salaire_base ||
                                    this.data.montantNet || 0;
    this.salaireBase.montant = Number(salaireBaseFromContrat);
    this.salaireBase.checked = true; // Coché par défaut

    // Charger les primes existantes depuis le bulletin
    const existingPrimes = this.data.primes || [];

    if (existingPrimes.length > 0) {
      existingPrimes.forEach((prime: any) => {
        const libelle = prime.libelle || '';
        const montant = Number(prime.montant || 0);
        const nature = prime.nature; // 1 = gains, 0 = deduction

        // Vérifier si c'est une prime prédéfinie
        const predefinedPrime = this.primesOptions.find(p => p.libelle === libelle);

        if (predefinedPrime) {
          // Prime prédéfinie - cocher et mettre à jour le montant
          predefinedPrime.checked = true;
          predefinedPrime.montant = montant;
          predefinedPrime.bulletinLineId = prime.id;
        } else {
          // Prime personnalisée - ajouter aux éléments custom
          const customItem: BulletinLine = {
            id: prime.id,
            libelle: libelle,
            description: prime.description || '',
            nature: nature,
            montant: montant,
            isCustom: true
          };

          if (nature === 1) {
            this.customEncaissements.push(customItem);
          } else {
            this.customDecaissements.push(customItem);
          }
        }
      });
    }

    // Mettre à jour le montant déjà payé
    const paidSalaries = this.data.paidSalaries || [];
    const totalPaid = paidSalaries.reduce((sum: number, p: any) => sum + Number(p.montant || 0), 0);
    this.data.salaire_payer = totalPaid || this.data.salaire_payer || 0;
    this.data.montantPaye = this.data.salaire_payer;

    this.loadingBulletin = false;
  }

  // Vérifier si un libellé existe déjà
  libelleExists(libelle: string): boolean {
    // Vérifier dans les primes prédéfinies
    const inPredefined = this.primesOptions.some(p => p.libelle.toLowerCase() === libelle.toLowerCase());
    if (inPredefined) return true;

    // Vérifier dans les éléments personnalisés
    const inEncaissements = this.customEncaissements.some(e => e.libelle.toLowerCase() === libelle.toLowerCase());
    const inDecaissements = this.customDecaissements.some(d => d.libelle.toLowerCase() === libelle.toLowerCase());

    // Vérifier le salaire de base
    if (libelle.toLowerCase() === 'salaire de base') return true;

    return inEncaissements || inDecaissements;
  }

  // Extraire les éléments personnalisés
  extractCustomItems(): void {
    const predefinedLabels = [
      'Salaire de base',
      ...this.primesOptions.map(p => p.libelle)
    ];

    this.bulletinLines.forEach(line => {
      if (!predefinedLabels.includes(line.libelle)) {
        if (line.nature === 1) { // 1 = gains
          this.customEncaissements.push({ ...line, isCustom: true });
        } else { // 0 = deduction
          this.customDecaissements.push({ ...line, isCustom: true });
        }
      }
    });
  }

  // Toggle salaire de base (local uniquement)
  toggleSalaireBase(): void {
    // Permettre de cocher même avec montant 0
    if (!this.salaireBase.checked && this.salaireBase.montant < 0) {
      this.toastr.warning('Le montant ne peut pas être négatif');
      return;
    }
    this.salaireBase.checked = !this.salaireBase.checked;
  }

  // Toggle une prime prédéfinie (local uniquement)
  togglePrime(prime: PrimeOption): void {
    // Permettre de cocher même avec montant 0, bloquer seulement si < 0
    if (!prime.checked && prime.montant < 0) {
      this.toastr.warning('Le montant ne peut pas être négatif');
      return;
    }
    prime.checked = !prime.checked;
  }

  // Mettre à jour le montant d'une prime
  updatePrimeMontant(prime: PrimeOption, event: any): void {
    const value = this.parseNumber(event.target.value);
    prime.montant = value;
  }

  // Mettre à jour le salaire de base
  updateSalaireBaseMontant(event: any): void {
    const value = this.parseNumber(event.target.value);
    this.salaireBase.montant = value;
  }

  // Ajouter un élément personnalisé (local uniquement)
  addCustomItem(): void {
    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }

    const { libelle, description, montant, type } = this.itemForm.value;

    // Vérifier si le libellé existe déjà
    if (this.libelleExists(libelle)) {
      this.toastr.warning('Un élément avec ce libellé existe déjà');
      return;
    }

    // Générer un ID temporaire unique pour l'élément personnalisé
    const tempId = Date.now();

    // Ajouter comme prime option pour pouvoir cocher/décocher
    const newPrime: PrimeOption = {
      id: tempId,
      libelle,
      montant,
      checked: true, // Coché par défaut
      type: type as 'encaissement' | 'decaissement',
      saving: false
    };

    // Ajouter aux options de primes
    this.primesOptions.push(newPrime);

    // Aussi ajouter aux custom arrays pour le tracking
    const newItem: BulletinLine = {
      id: tempId,
      libelle,
      description: description || '',
      nature: type === 'encaissement' ? 1 : 0,
      montant,
      isCustom: true
    };

    if (type === 'encaissement') {
      this.customEncaissements.push(newItem);
    } else {
      this.customDecaissements.push(newItem);
    }

    this.itemForm.reset({ type: 'encaissement' });
    this.toastr.success(`${libelle} ajouté aux ${type === 'encaissement' ? 'gains' : 'retenues'}`);
    this.toastr.success('Élément ajouté à la liste');
  }

  // Supprimer un élément personnalisé (local uniquement)
  removeCustomItem(item: BulletinLine, type: 'encaissement' | 'decaissement'): void {
    // Supprimer des custom arrays
    if (type === 'encaissement') {
      this.customEncaissements = this.customEncaissements.filter(e => e.id !== item.id);
    } else {
      this.customDecaissements = this.customDecaissements.filter(d => d.id !== item.id);
    }

    // Supprimer aussi de primesOptions
    this.primesOptions = this.primesOptions.filter(p => p.id !== item.id);
  }

  // Vérifier si une prime est personnalisée (ajoutée via le formulaire)
  isCustomPrime(prime: PrimeOption): boolean {
    return this.customEncaissements.some(e => e.id === prime.id) ||
           this.customDecaissements.some(d => d.id === prime.id);
  }

  // Supprimer une prime personnalisée
  removeCustomPrime(prime: PrimeOption): void {
    // Supprimer de primesOptions
    this.primesOptions = this.primesOptions.filter(p => p.id !== prime.id);

    // Supprimer des custom arrays
    this.customEncaissements = this.customEncaissements.filter(e => e.id !== prime.id);
    this.customDecaissements = this.customDecaissements.filter(d => d.id !== prime.id);

    this.toastr.info(`${prime.libelle} supprimé`);
  }

  // ========== CALCULS ==========

  getTotalEncaissements(): number {
    let total = 0;

    // Salaire de base
    if (this.salaireBase.checked) {
      total += this.salaireBase.montant;
    }

    // Primes prédéfinies
    this.primesOptions
      .filter(p => p.checked && p.type === 'encaissement')
      .forEach(p => total += p.montant);

    // Éléments personnalisés
    this.customEncaissements.forEach(e => total += e.montant);

    return total;
  }

  getTotalDecaissements(): number {
    let total = 0;

    // Primes prédéfinies
    this.primesOptions
      .filter(p => p.checked && p.type === 'decaissement')
      .forEach(p => total += p.montant);

    // Éléments personnalisés
    this.customDecaissements.forEach(d => total += d.montant);

    return total;
  }

  getMontantNet(): number {
    return this.getTotalEncaissements() - this.getTotalDecaissements();
  }

  getReste(): number {
    const paye = Number(this.data.salaire_payer || this.data.montantPaye || this.data.paye || 0);
    return this.getMontantNet() - paye;
  }

  // ========== UTILITAIRES ==========

  parseNumber(value: string): number {
    if (!value) return 0;
    const cleaned = value.toString().replace(/[^\d]/g, '');
    return parseInt(cleaned, 10) || 0;
  }

  getInitials(): string {
    const p = this.data.prenom || '';
    const n = this.data.nom || '';
    return (p.charAt(0) + n.charAt(0)).toUpperCase();
  }

  getCurrentDate(): string {
    return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  getPeriode(): string {
    return this.data.mois && this.data.annee
      ? `${this.data.mois} ${this.data.annee}`
      : new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  // ========== ACTIONS ==========

  close(): void {
    this.dialogRef.close(true); // Toujours refresh car on sauvegarde en temps réel
  }

  saveBulletin(): void {
    // Collecter toutes les primes sélectionnées et les éléments personnalisés
    // NOTE: Le salaire de base n'est PAS inclus dans le payload - il est géré par le backend
    const primesToSave: any[] = [];

    // Primes prédéfinies cochées
    this.primesOptions.filter(p => p.checked).forEach(p => {
      primesToSave.push({
        libelle: p.libelle,
        description: '',
        nature: p.type === 'encaissement' ? 1 : 0,
        montant: p.montant
      });
    });

    // Éléments personnalisés (encaissements)
    this.customEncaissements.forEach(e => {
      primesToSave.push({
        libelle: e.libelle,
        description: e.description || '',
        nature: 1,
        montant: e.montant
      });
    });

    // Éléments personnalisés (décaissements)
    this.customDecaissements.forEach(d => {
      primesToSave.push({
        libelle: d.libelle,
        description: d.description || '',
        nature: 0,
        montant: d.montant
      });
    });

    // On peut enregistrer même sans primes - le backend utilisera le salaire de base du contrat

    // Construire le message de confirmation avec détails
    const totalGains = this.getTotalEncaissements();
    const totalDeductions = this.getTotalDecaissements();
    const netAPayer = this.getMontantNet();

    const confirmMessage = `
      <div class="confirm-content">
        <div class="warning-box">
          <p class="warning-title">⚠️ Action irréversible</p>
          <p class="warning-text">Une fois enregistré, ce bulletin ne pourra plus être modifié.</p>
        </div>

        <p class="section-title">Récapitulatif du bulletin :</p>

        <div class="recap-box">
          <div class="recap-row">
            <span class="recap-label">Total Gains</span>
            <span class="recap-value positive">${totalGains.toLocaleString('fr-FR')} GNF</span>
          </div>
          <div class="recap-row">
            <span class="recap-label">Total Retenues</span>
            <span class="recap-value negative">-${totalDeductions.toLocaleString('fr-FR')} GNF</span>
          </div>
          <div class="recap-row net-row">
            <span class="recap-label">Net à Payer</span>
            <span class="recap-value net">${netAPayer.toLocaleString('fr-FR')} GNF</span>
          </div>
        </div>

        <p class="note-text">Cliquez sur <strong>Confirmer</strong> pour valider définitivement ce bulletin.</p>
      </div>
    `;

    // Afficher le dialog de confirmation
    const dialogRef = this.dialog.open(ConfirmActionDialogComponent, {
      width: '480px',
      data: {
        title: 'Confirmer l\'enregistrement',
        message: confirmMessage,
        confirmText: 'Confirmer',
        cancelText: 'Annuler',
        icon: 'save',
        color: 'warning',
        isHtml: true
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.doSaveBulletin(primesToSave);
      }
    });
  }

  private doSaveBulletin(primesToSave: any[]): void {
    this.savingBulletin = true;
    const bulletinData = {
      pay_slip_id: this.data.pay_slip_id || this.data.id,
      primes: primesToSave
    };

    this.api.create('rh', 'pay-slips/build', bulletinData).subscribe({
      next: () => {
        this.savingBulletin = false;
        this.toastr.success('Bulletin enregistré avec succès');
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.savingBulletin = false;
        this.toastr.error(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  // ========== IMPRESSION ==========

  printBulletin(): void {
    const employeeName = `${this.data.prenom || ''} ${this.data.nom || ''}`.trim();

    let encaissementRows = '';
    if (this.salaireBase.checked) {
      encaissementRows += `<tr><td>Salaire de base</td><td class="amount">${this.salaireBase.montant.toLocaleString('fr-FR')}</td></tr>`;
    }
    this.primesOptions.filter(p => p.checked && p.type === 'encaissement').forEach(p => {
      encaissementRows += `<tr><td>${p.libelle}</td><td class="amount">${p.montant.toLocaleString('fr-FR')}</td></tr>`;
    });
    this.customEncaissements.forEach(e => {
      encaissementRows += `<tr><td>${e.libelle}</td><td class="amount">${e.montant.toLocaleString('fr-FR')}</td></tr>`;
    });

    let decaissementRows = '';
    this.primesOptions.filter(p => p.checked && p.type === 'decaissement').forEach(p => {
      decaissementRows += `<tr><td>${p.libelle}</td><td class="amount negative">- ${p.montant.toLocaleString('fr-FR')}</td></tr>`;
    });
    this.customDecaissements.forEach(d => {
      decaissementRows += `<tr><td>${d.libelle}</td><td class="amount negative">- ${d.montant.toLocaleString('fr-FR')}</td></tr>`;
    });

    const html = `
      <div class="bulletin">
        <header>
          <div class="logo-section">
            <h1>${this.entreprise.nom}</h1>
            <p>${this.entreprise.adresse}</p>
            <p>Tél: ${this.entreprise.telephone}</p>
          </div>
          <div class="title-section">
            <h2>BULLETIN DE PAIE</h2>
            <p>Période: ${this.getPeriode()}</p>
            <p>Édité le: ${this.getCurrentDate()}</p>
          </div>
        </header>

        <section class="employee">
          <h3>Informations Employé</h3>
          <div class="info-grid">
            <div><span>Nom complet:</span><strong>${employeeName}</strong></div>
            <div><span>Matricule:</span><strong>${this.data.matricule || this.data.code_employee}</strong></div>
            <div><span>Département:</span><strong>${this.data.departement || 'N/A'}</strong></div>
            <div><span>Fonction:</span><strong>${this.data.fonction || 'N/A'}</strong></div>
          </div>
        </section>

        <section class="gains">
          <h3>Gains et Indemnités</h3>
          <table>
            <thead><tr><th>Désignation</th><th>Montant (GNF)</th></tr></thead>
            <tbody>
              ${encaissementRows || '<tr><td colspan="2" class="empty">Aucun élément</td></tr>'}
            </tbody>
            <tfoot><tr><td><strong>Total Gains</strong></td><td class="amount"><strong>${this.getTotalEncaissements().toLocaleString('fr-FR')}</strong></td></tr></tfoot>
          </table>
        </section>

        <section class="deductions">
          <h3>Retenues et Cotisations</h3>
          <table>
            <thead><tr><th>Désignation</th><th>Montant (GNF)</th></tr></thead>
            <tbody>
              ${decaissementRows || '<tr><td colspan="2" class="empty">Aucune retenue</td></tr>'}
            </tbody>
            <tfoot><tr><td><strong>Total Retenues</strong></td><td class="amount negative"><strong>- ${this.getTotalDecaissements().toLocaleString('fr-FR')}</strong></td></tr></tfoot>
          </table>
        </section>

        <section class="summary">
          <div class="net-box">
            <span>NET À PAYER</span>
            <strong>${this.getMontantNet().toLocaleString('fr-FR')} GNF</strong>
          </div>
          <div class="payment-info">
            <div><span>Déjà payé:</span><strong>${(this.data.montantPaye || 0).toLocaleString('fr-FR')} GNF</strong></div>
            <div><span>Reste à payer:</span><strong>${this.getReste().toLocaleString('fr-FR')} GNF</strong></div>
          </div>
        </section>

        <section class="signatures">
          <div class="sig-box"><p>L'Employeur</p><div class="sig-line"></div><span>Signature et cachet</span></div>
          <div class="sig-box"><p>L'Employé</p><div class="sig-line"></div><span>Lu et approuvé</span></div>
        </section>

        <footer><p>Ce document est un bulletin de paie officiel - ${this.entreprise.nom}</p></footer>
      </div>
    `;

    printJS({
      printable: html,
      type: 'raw-html',
      documentTitle: `Bulletin_${employeeName}`,
      style: this.getPrintStyles()
    });
  }

  getPrintStyles(): string {
    return `
      @page { size: A4; margin: 15mm; }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; color: #333; line-height: 1.5; }
      .bulletin { max-width: 190mm; margin: 0 auto; }
      header { display: flex; justify-content: space-between; padding-bottom: 15px; border-bottom: 3px solid #2563eb; margin-bottom: 20px; }
      .logo-section h1 { font-size: 18pt; color: #1e40af; margin-bottom: 5px; }
      .logo-section p { font-size: 9pt; color: #666; }
      .title-section { text-align: right; }
      .title-section h2 { font-size: 14pt; color: #1e40af; text-transform: uppercase; letter-spacing: 1px; }
      .title-section p { font-size: 9pt; color: #666; }
      section { margin-bottom: 15px; }
      section h3 { font-size: 10pt; color: #1e40af; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
      .employee .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .employee .info-grid div { font-size: 9pt; }
      .employee .info-grid span { color: #666; }
      .employee .info-grid strong { color: #111; margin-left: 5px; }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 8px 10px; text-align: left; border: 1px solid #e5e7eb; font-size: 9pt; }
      th { background: #f3f4f6; font-weight: 600; color: #374151; }
      .amount { text-align: right; font-family: 'Courier New', monospace; }
      .amount.negative { color: #dc2626; }
      tfoot td { background: #f9fafb; font-weight: 600; }
      .empty { text-align: center; font-style: italic; color: #9ca3af; }
      .summary { background: #f0f9ff; padding: 15px; border-radius: 8px; margin-top: 15px; }
      .net-box { display: flex; justify-content: space-between; align-items: center; background: #1e40af; color: white; padding: 12px 15px; border-radius: 6px; margin-bottom: 10px; }
      .net-box span { font-size: 11pt; }
      .net-box strong { font-size: 14pt; font-family: 'Courier New', monospace; }
      .payment-info { display: flex; justify-content: space-around; }
      .payment-info div { font-size: 9pt; }
      .payment-info span { color: #666; }
      .payment-info strong { color: #111; margin-left: 5px; }
      .signatures { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; }
      .sig-box { width: 40%; text-align: center; }
      .sig-box p { font-size: 10pt; font-weight: 600; margin-bottom: 40px; }
      .sig-line { border-bottom: 1px solid #9ca3af; margin-bottom: 5px; }
      .sig-box span { font-size: 8pt; color: #6b7280; }
      footer { margin-top: 30px; padding-top: 10px; border-top: 1px solid #e5e7eb; text-align: center; }
      footer p { font-size: 8pt; color: #9ca3af; }
    `;
  }
}
