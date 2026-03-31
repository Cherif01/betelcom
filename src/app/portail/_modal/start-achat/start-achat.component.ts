import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface PurchaseItem {
  id?: number | null;
  designation: string;
  nombre: number;
  unite: string;
  prix_unitaire: number;
  total: number;
}

interface DemandeInfo {
  reference: string;
  description: string;
  type_demande_id: number | null;
  type_doc: string;
  tva: number;
  status: 'draft' | 'soumis';
  date: string;
}

@Component({
  selector: 'app-start-achat',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './start-achat.component.html',
  styleUrls: ['./start-achat.component.scss'],
})
export class StartAchatComponent implements OnInit {
  isInitialized = false;
  isLoading = false;
  isEditMode = false;
  isDragging = false;
  typeDocument: 'ACHAT' | 'REQUISITION' = 'ACHAT';
  isServiceAchat = false; // Indique si l'utilisateur est du service ACHAT

  initForm!: FormGroup;
  articleForm!: FormGroup;

  items: PurchaseItem[] = [];
  demandeId: number | null = null;
  typeDemande: any[] = [];
  selectedFiles: File[] = [];
  currentUser: any = null;

  demandeInfo: DemandeInfo = {
    reference: '',
    description: '',
    type_demande_id: null,
    type_doc: 'ACHAT',
    tva: 0,
    status: 'draft',
    date: new Date().toLocaleDateString('fr-FR'),
  };

  companyInfo = {
    nom: 'BETELCOM SARL',
    adresse: '123 Avenue Principale, Conakry',
    tel: '+224 XXX XX XX XX',
  };

  toast = {
    show: false,
    type: 'success' as 'success' | 'error',
    message: '',
  };

  constructor(
    private fb: FormBuilder,
    private publicService: PublicServiceService,
    private dialogRef: MatDialogRef<StartAchatComponent>,
    @Inject(MAT_DIALOG_DATA) public dialogData: any,
  ) {}

  ngOnInit(): void {
    // Charger les infos de l'utilisateur courant
    this.loadCurrentUser();

    // Déterminer le type de document depuis dialogData
    if (this.dialogData) {
      if (this.dialogData.mode === 'create') {
        this.typeDocument = this.dialogData.type || 'ACHAT';
        this.demandeInfo.type_doc = this.typeDocument;
      } else if (this.dialogData.mode === 'edit') {
        this.typeDocument = this.dialogData.type_doc || 'ACHAT';
        this.loadExistingDemande();
      }
    }

    // Initialiser les formulaires immédiatement pour éviter l'erreur NG01052
    this.initForms();

    // Charger les types de demandes (optionnel, pour afficher les labels)
    this.loadTypeDemandes();
  }

  private loadCurrentUser(): void {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        this.currentUser = JSON.parse(userStr);
        // Vérifier si l'utilisateur appartient au service ACHAT
        this.isServiceAchat = this.checkIfServiceAchat();
      } catch (e) {
        this.currentUser = null;
      }
    }
  }

  private checkIfServiceAchat(): boolean {
    if (!this.currentUser) return false;

    // Vérifier dans les services de l'utilisateur
    const services = this.currentUser.services || [];
    return services.some(
      (s: any) =>
        s.libelle?.toUpperCase().includes('ACHAT') ||
        s.name?.toUpperCase().includes('ACHAT'),
    );
  }

  /**
   * Détermine si l'upload de fichiers est disponible
   * - REQUISITION: toujours lors de la création
   * - ACHAT: uniquement lors de la modification par le SERVICE ACHAT
   */
  canUploadFiles(): boolean {
    if (this.typeDocument === 'REQUISITION') {
      // Réquisition: upload disponible à la création
      return true;
    } else if (this.typeDocument === 'ACHAT') {
      // Achat: upload uniquement en mode édition et si utilisateur est du service ACHAT
      return this.isEditMode && this.isServiceAchat;
    }
    return false;
  }

  private initForms(): void {
    // Générer la référence automatiquement en mode création
    const generatedRef = this.isEditMode ? '' : this.generateReference();

    // Obtenir l'ID du type de demande depuis les données chargées
    const typeDemandeId = this.getTypeDemandeId();

    this.initForm = this.fb.group({
      reference: [generatedRef],
      description: [''],
      type_demande_id: [{ value: typeDemandeId, disabled: true }],
      tva: [0],
    });

    // Formulaire article différent selon le type
    if (this.typeDocument === 'ACHAT') {
      this.articleForm = this.fb.group({
        designation: ['', [Validators.required, Validators.minLength(2)]],
        nombre: [1, [Validators.required, Validators.min(1)]],
        unite: [''],
        prix_unitaire: [0], // Non requis pour ACHAT
      });
    } else {
      // RÉQUISITION
      this.articleForm = this.fb.group({
        designation: ['', [Validators.required, Validators.minLength(2)]],
        nombre: [1, [Validators.required, Validators.min(1)]],
        unite: [''], // Non utilisé pour RÉQUISITION
        prix_unitaire: [0, [Validators.required, Validators.min(0)]], // Requis pour RÉQUISITION
      });
    }
  }

  /**
   * Génère une référence automatique au format:
   * - ACHAT: ACH-YYMMDD-XXXX
   * - REQUISITION: REQ-YYMMDD-XXXX
   */
  private generateReference(): string {
    const now = new Date();
    const yy = now.getFullYear().toString().slice(-2);
    const mm = (now.getMonth() + 1).toString().padStart(2, '0');
    const dd = now.getDate().toString().padStart(2, '0');
    const dateStr = `${yy}${mm}${dd}`;

    // Générer un numéro séquentiel aléatoire à 4 chiffres
    const seq = Math.floor(1000 + Math.random() * 9000).toString();

    const prefix = this.typeDocument === 'ACHAT' ? 'ACH' : 'REQ';
    return `${prefix}-${dateStr}-${seq}`;
  }

  private loadTypeDemandes(): void {
    this.publicService.getall('portail', 'type-demandes').subscribe({
      next: (res: any) => {
        this.typeDemande = res.data || [];
      },
      error: () => {
        this.showToast('error', 'Erreur de chargement des types');
      },
    });
  }

  /**
   * Retourne l'ID du type de demande selon le type de document
   * ACHAT = 1, REQUISITION = 2
   */
  private getTypeDemandeId(): number {
    return this.typeDocument === 'ACHAT' ? 1 : 2;
  }

  // Filtrer les types de demande selon le type de document
  getFilteredTypeDemande(): any[] {
    if (!this.typeDemande || this.typeDemande.length === 0) {
      return [];
    }

    // Filtrer selon le type de document
    // Si vous avez un champ 'type_doc' dans vos types de demande
    return this.typeDemande.filter((type: any) => {
      // Si le type a un champ qui indique pour quel type_doc il est
      // Sinon retourner tous les types
      if (type.type_doc) {
        return type.type_doc === this.typeDocument;
      }
      // Si pas de filtre spécifique, retourner tous
      return true;
    });
  }

  private loadExistingDemande(): void {
    this.isEditMode = true;
    const demande = this.dialogData;

    this.demandeId = demande.id;
    this.typeDocument = demande.type_doc || 'ACHAT';

    this.demandeInfo = {
      reference: demande.reference || '',
      description: demande.description || '',
      type_demande_id: demande.type_demande_id,
      type_doc: demande.type_doc || 'ACHAT',
      tva: demande.tva || 0,
      status: demande.status || 'draft',
      date: demande.created_at
        ? new Date(demande.created_at).toLocaleDateString('fr-FR')
        : new Date().toLocaleDateString('fr-FR'),
    };

    this.initForm.patchValue({
      reference: this.demandeInfo.reference,
      description: this.demandeInfo.description,
      type_demande_id: this.demandeInfo.type_demande_id,
      tva: this.demandeInfo.tva,
    });

    if (demande.details && Array.isArray(demande.details)) {
      this.items = demande.details.map((detail: any) => ({
        id: detail.id,
        designation: detail.designation || '',
        nombre: parseInt(detail.nombre || 0, 10),
        unite: detail.unite || '',
        prix_unitaire: parseFloat(
          detail.unit_price || detail.prix_unitaire || 0,
        ),
        total:
          parseInt(detail.nombre || 0, 10) *
          parseFloat(detail.unit_price || detail.prix_unitaire || 0),
      }));
    }

    this.isInitialized = true;
    this.showToast('success', 'Demande chargée en mode édition');
  }

  initializeDemande(): void {
    if (this.initForm.invalid) {
      this.markFormTouched(this.initForm);
      this.showToast('error', 'Veuillez sélectionner un type de demande');
      return;
    }

    if (this.isEditMode && this.demandeId) {
      Object.assign(this.demandeInfo, this.initForm.value);
      this.isInitialized = true;
      this.showToast('success', 'Informations mises à jour');
      return;
    }

    const formValues = this.initForm.getRawValue(); // Utiliser getRawValue() pour inclure les champs disabled

    // Vérifier que le type_demande_id est valide
    if (!formValues.type_demande_id) {
      this.showToast(
        'error',
        'Type de demande non trouvé. Veuillez réessayer.',
      );
      console.error(
        'type_demande_id non trouvé. Types disponibles:',
        this.typeDemande,
      );
      return;
    }

    this.isLoading = true;
    const formData = new FormData();

    // Toujours envoyer la référence et la description (même si vide)
    formData.append('reference', formValues.reference || '');
    formData.append('description', formValues.description || '');
    // type_demande_id: ID dynamique depuis la table type_demandes
    formData.append('type_demande_id', formValues.type_demande_id.toString());
    formData.append('type_doc', this.typeDocument);
    formData.append('status', 'draft'); // Toujours créer en brouillon
    formData.append('tva', (formValues.tva || 0).toString());

    // Ajouter les fichiers si autorisé (REQUISITION ou ACHAT par SERVICE ACHAT)
    if (this.canUploadFiles() && this.selectedFiles.length > 0) {
      this.selectedFiles.forEach((file, index) => {
        formData.append(`files[${index}]`, file, file.name);
      });
    }

    this.publicService.create('portail', 'init-demandes', formData).subscribe({
      next: (response: any) => {
        this.isLoading = false;
        if (response.status === 1) {
          this.demandeId = response.data?.id;
          Object.assign(this.demandeInfo, {
            reference: formValues.reference || '',
            description: formValues.description || '',
            type_demande_id: formValues.type_demande_id,
            type_doc: this.typeDocument,
            tva: formValues.tva || 0,
          });
          this.isInitialized = true;
          this.selectedFiles = [];
          this.showToast('success', 'Demande créée avec succès');
        } else {
          this.showToast('error', response.message || 'Erreur de création');
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.showToast('error', err?.error?.message || 'Erreur serveur');
      },
    });
  }

  onFileSelect(event: any): void {
    const files = Array.from(event.target.files || []) as File[];
    this.addFiles(files);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    const files = Array.from(event.dataTransfer?.files || []) as File[];
    this.addFiles(files);
  }

  private addFiles(files: File[]): void {
    const validFiles = files.filter((f) => {
      if (f.size > 10 * 1024 * 1024) {
        this.showToast('error', `${f.name} dépasse 10 Mo`);
        return false;
      }
      return true;
    });

    this.selectedFiles.push(...validFiles);
    if (validFiles.length > 0) {
      this.showToast('success', `${validFiles.length} fichier(s) ajouté(s)`);
    }
  }

  removeFile(index: number): void {
    this.selectedFiles.splice(index, 1);
  }

  getFileIcon(type: string): string {
    if (type.includes('pdf')) return 'picture_as_pdf';
    if (type.includes('word') || type.includes('document'))
      return 'description';
    if (type.includes('image')) return 'image';
    return 'insert_drive_file';
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  addItem(): void {
    if (this.articleForm.invalid) {
      this.markFormTouched(this.articleForm);
      return;
    }

    const formValue = this.articleForm.value;

    const newItem: PurchaseItem = {
      id: null,
      designation: formValue.designation,
      nombre: formValue.nombre,
      unite: this.typeDocument === 'ACHAT' ? formValue.unite : '',
      prix_unitaire:
        this.typeDocument === 'REQUISITION' ? formValue.prix_unitaire : 0,
      // Pour une réquisition, le montant est la valeur exacte (pas prix * nombre)
      total: this.typeDocument === 'REQUISITION' ? formValue.prix_unitaire : 0,
    };

    this.items.push(newItem);

    // Réinitialiser le formulaire
    if (this.typeDocument === 'ACHAT') {
      this.articleForm.reset({
        designation: '',
        nombre: 1,
        unite: '',
        prix_unitaire: 0,
      });
    } else {
      this.articleForm.reset({
        designation: '',
        nombre: 1,
        unite: '',
        prix_unitaire: 0,
      });
    }

    this.showToast('success', 'Article ajouté');
  }

  removeItem(index: number): void {
    const item = this.items[index];

    if (item.id) {
      this.publicService
        .delete('portail', 'detail-demandes', item.id)
        .subscribe({
          next: (res: any) => {
            if (res.status === 1) {
              this.items.splice(index, 1);
              this.showToast('success', 'Article supprimé');
            }
          },
          error: () => this.showToast('error', 'Erreur de suppression'),
        });
    } else {
      this.items.splice(index, 1);
    }
  }

  calculateSubtotal(): number {
    if (this.typeDocument === 'REQUISITION') {
      // Pour une réquisition, le montant est la valeur exacte (pas prix unitaire * nombre)
      // On fait simplement la somme des montants
      return this.items.reduce(
        (sum, item) => sum + (item.prix_unitaire || 0),
        0,
      );
    }
    return 0;
  }

  calculateTVA(): number {
    return (this.calculateSubtotal() * this.demandeInfo.tva) / 100;
  }

  calculateTotal(): number {
    return this.calculateSubtotal() + this.calculateTVA();
  }

  saveDraft(): void {
    if (!this.demandeId || this.items.length === 0) {
      this.showToast('error', 'Ajoutez au moins un article');
      return;
    }

    this.isLoading = true;

    // D'abord, mettre à jour les infos de la demande (description, reference, etc.)
    const updateData = new FormData();
    updateData.append('reference', this.demandeInfo.reference || '');
    updateData.append('description', this.demandeInfo.description || '');
    updateData.append(
      'type_demande_id',
      (this.demandeInfo.type_demande_id || this.getTypeDemandeId()).toString(),
    );
    updateData.append('type_doc', this.typeDocument);
    updateData.append('tva', (this.demandeInfo.tva || 0).toString());
    updateData.append('_method', 'PUT'); // Laravel method spoofing

    // Mettre à jour la demande principale
    this.publicService
      .create('portail', `init-demandes/${this.demandeId}`, updateData)
      .subscribe({
        next: () => {
          // Ensuite sauvegarder les détails
          const payload = {
            init_demande_id: this.demandeId,
            details: this.items.map((item) => ({
              id: item.id || null,
              designation: item.designation,
              nombre: item.nombre,
              unite: item.unite || '',
              unit_price: item.prix_unitaire || 0,
            })),
          };

          this.publicService
            .create('portail', 'detail-demandes', payload)
            .subscribe({
              next: (res: any) => {
                this.isLoading = false;
                if (res.status === 1) {
                  // Fermer immédiatement le dialog avec succès
                  this.dialogRef.close({
                    success: true,
                    message: 'Brouillon enregistré avec succès',
                  });
                } else {
                  this.showToast('error', res.message);
                }
              },
              error: () => {
                this.isLoading = false;
                this.showToast('error', "Erreur d'enregistrement des articles");
              },
            });
        },
        error: (err) => {
          this.isLoading = false;
          console.error('Erreur mise à jour demande:', err);
          this.showToast('error', 'Erreur de mise à jour de la demande');
        },
      });
  }

  newDemande(): void {
    this.dialogRef.close({ success: true, newDemande: true });
  }

  annulerDemande(): void {
    // Si une demande a été créée (a un ID) et qu'elle est en brouillon, la supprimer
    if (this.demandeId && this.demandeInfo.status === 'draft') {
      if (confirm('Voulez-vous vraiment annuler et supprimer cette demande ?')) {
        this.publicService.delete('portail', 'init-demandes', this.demandeId).subscribe({
          next: () => {
            this.dialogRef.close({ deleted: true });
          },
          error: () => {
            this.dialogRef.close();
          },
        });
      }
    } else {
      this.dialogRef.close();
    }
  }

  fermerDialog(): void {
    if (
      this.isInitialized &&
      this.items.length > 0 &&
      this.demandeInfo.status !== 'soumis'
    ) {
      if (
        confirm(
          'Des modifications non sauvegardées seront perdues. Continuer ?',
        )
      ) {
        this.dialogRef.close();
      }
    } else {
      this.dialogRef.close();
    }
  }

  getTypeName(typeId: number | null): string {
    if (!typeId) return 'Non spécifié';
    const type = this.typeDemande.find((t: any) => t.id === typeId);
    return type?.libelle || 'Non spécifié';
  }

  get dialogTitle(): string {
    if (this.isEditMode) {
      return this.typeDocument === 'ACHAT'
        ? "Modifier la Demande d'Achat"
        : 'Modifier la Réquisition';
    }
    return this.typeDocument === 'ACHAT'
      ? "Nouvelle Demande d'Achat"
      : 'Nouvelle Réquisition';
  }

  get documentLabel(): string {
    return this.typeDocument === 'ACHAT' ? "BON D'ACHAT" : 'RÉQUISITION';
  }

  private markFormTouched(form: FormGroup): void {
    Object.keys(form.controls).forEach((key) => {
      form.get(key)?.markAsTouched();
    });
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.toast = { show: true, type, message };
    setTimeout(() => (this.toast.show = false), 3000);
  }
}
