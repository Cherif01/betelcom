import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface ArticleEdit {
  id: number;
  designation: string;
  nombre: number;
  unite: string;
  prix_unitaire: number;
  total: number;
}

interface UploadedFile {
  id?: number;
  name: string;
  size: number;
  type: string;
  url?: string;
  isExisting?: boolean;
}

@Component({
  selector: 'app-edit-achat-dialog',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './edit-achat-dialog.component.html',
  styleUrl: './edit-achat-dialog.component.scss',
})
export class EditAchatDialogComponent implements OnInit {
  editForm!: FormGroup;
  isLoadingPrices = false;
  isLoadingFiles = false;
  articles: ArticleEdit[] = [];

  // Files management
  selectedFiles: File[] = [];
  existingFiles: UploadedFile[] = [];
  isDragging = false;

  demandeInfo = {
    reference: '',
    type_demande: '',
    tva: 0,
    date: '',
  };

  toast = {
    show: false,
    type: 'success' as 'success' | 'error',
    message: '',
  };

  // Success states for each panel
  pricesSaved = false;
  filesSaved = false;

  constructor(
    private fb: FormBuilder,
    private publicService: PublicServiceService,
    private dialogRef: MatDialogRef<EditAchatDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    // Prevent dialog from closing on backdrop click
    this.dialogRef.disableClose = true;
  }

  ngOnInit(): void {
    this.initForm();
    this.loadDemandeData();
  }

  private initForm(): void {
    this.editForm = this.fb.group({
      articles: this.fb.array([]),
    });
  }

  private loadDemandeData(): void {
    if (!this.data?.id) return;

    const demande = this.data;

    this.demandeInfo = {
      reference: demande.reference || 'N/A',
      type_demande: demande.type_demande || 'N/A',
      tva: demande.tva || 0,
      date: demande.created_at
        ? new Date(demande.created_at).toLocaleDateString('fr-FR')
        : new Date().toLocaleDateString('fr-FR'),
    };

    if (demande.details && Array.isArray(demande.details)) {
      this.articles = demande.details.map((detail: any) => ({
        id: detail.id,
        designation: detail.designation || '',
        nombre: parseInt(detail.nombre || 1, 10),
        unite: detail.unite || 'Unité',
        prix_unitaire: parseFloat(detail.unit_price || detail.prix_unitaire || 0),
        total: parseInt(detail.nombre || 1, 10) * parseFloat(detail.unit_price || detail.prix_unitaire || 0),
      }));

      // Create FormGroups for each article
      const articlesArray = this.editForm.get('articles') as FormArray;
      this.articles.forEach((article) => {
        articlesArray.push(this.createArticleFormGroup(article));
      });
    }

    // Load existing files if any
    if (demande.files && Array.isArray(demande.files)) {
      this.existingFiles = demande.files.map((file: any) => ({
        id: file.id,
        name: file.original_name || file.name || 'Fichier',
        size: file.size || 0,
        type: file.mime_type || file.type || '',
        url: file.url || file.path,
        isExisting: true,
      }));
    }
  }

  private createArticleFormGroup(article?: ArticleEdit): FormGroup {
    // Service Achat: peut modifier uniquement les prix
    return this.fb.group({
      id: [article?.id || null],
      designation: [article?.designation || ''],
      nombre: [article?.nombre || 1],
      unite: [article?.unite || ''],
      prix_unitaire: [article?.prix_unitaire || 0, [Validators.required, Validators.min(0)]],
    });
  }

  get articlesArray(): FormArray {
    return this.editForm.get('articles') as FormArray;
  }

  getArticleGroup(index: number): FormGroup {
    return this.articlesArray.at(index) as FormGroup;
  }

  onPrixChange(index: number): void {
    const article = this.articles[index];
    const formGroup = this.getArticleGroup(index);
    const newPrix = formGroup.get('prix_unitaire')?.value || 0;

    article.prix_unitaire = newPrix;
    article.total = article.nombre * newPrix;
    this.pricesSaved = false;
  }

  calculateSubtotal(): number {
    return this.articles.reduce((sum, item) => sum + item.total, 0);
  }

  calculateTVA(): number {
    return (this.calculateSubtotal() * this.demandeInfo.tva) / 100;
  }

  calculateTotal(): number {
    return this.calculateSubtotal() + this.calculateTVA();
  }

  // ============================================
  // PRICES SECTION (Service Achat)
  // ============================================

  savePrices(): void {
    if (this.editForm.invalid) {
      this.markFormTouched();
      this.showToast('error', 'Veuillez vérifier les prix saisis');
      return;
    }

    if (this.articles.length === 0) {
      this.showToast('error', 'Aucun article à modifier');
      return;
    }

    this.isLoadingPrices = true;

    const payload = {
      init_demande_id: this.data.id,
      details: this.articles.map((article) => ({
        id: article.id || null,
        designation: article.designation,
        nombre: article.nombre,
        unite: article.unite || '',
        unit_price: article.prix_unitaire || 0,
      })),
    };

    this.publicService.create('portail', 'detail-demandes', payload).subscribe({
      next: (res: any) => {
        this.isLoadingPrices = false;
        if (res.status === 1) {
          this.pricesSaved = true;
          this.showToast('success', 'Prix mis à jour avec succès');
        } else {
          this.showToast('error', res.message || 'Erreur de mise à jour');
        }
      },
      error: (err) => {
        this.isLoadingPrices = false;
        this.showToast('error', err?.error?.message || 'Erreur serveur');
      },
    });
  }

  // ============================================
  // FILES SECTION
  // ============================================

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
      if (f.size > 5 * 1024 * 1024) {
        this.showToast('error', `${f.name} dépasse 5 Mo`);
        return false;
      }
      return true;
    });

    this.selectedFiles.push(...validFiles);
    this.filesSaved = false;
    if (validFiles.length > 0) {
      this.showToast('success', `${validFiles.length} fichier(s) ajouté(s)`);
    }
  }

  removeSelectedFile(index: number): void {
    this.selectedFiles.splice(index, 1);
    this.filesSaved = false;
  }

  removeExistingFile(index: number): void {
    const file = this.existingFiles[index];
    if (file.id) {
      // TODO: Call API to delete file when endpoint is ready
      // this.publicService.delete('portail', 'files', file.id).subscribe(...)
    }
    this.existingFiles.splice(index, 1);
    this.filesSaved = false;
  }

  getFileIcon(type: string): string {
    if (!type) return 'insert_drive_file';
    if (type.includes('pdf')) return 'picture_as_pdf';
    if (type.includes('word') || type.includes('document')) return 'description';
    if (type.includes('image')) return 'image';
    if (type.includes('excel') || type.includes('spreadsheet')) return 'table_chart';
    return 'insert_drive_file';
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  saveFiles(): void {
    if (this.selectedFiles.length === 0) {
      this.showToast('error', 'Aucun fichier à envoyer');
      return;
    }

    this.isLoadingFiles = true;

    const formData = new FormData();
    formData.append('init_demande_id', this.data.id.toString());

    this.selectedFiles.forEach((file) => {
      formData.append('files[]', file);
    });

    // Endpoint: init-demandes/attach-files (POST)
    this.publicService.create('portail', 'init-demandes/attach-files', formData).subscribe({
      next: (res: any) => {
        this.isLoadingFiles = false;
        if (res.status === 1) {
          this.filesSaved = true;
          // Move selected files to existing files
          this.selectedFiles.forEach((file) => {
            this.existingFiles.push({
              name: file.name,
              size: file.size,
              type: file.type,
              isExisting: true,
            });
          });
          this.selectedFiles = [];
          this.showToast('success', 'Fichiers envoyés avec succès');
        } else {
          this.showToast('error', res.message || 'Erreur d\'envoi');
        }
      },
      error: (err) => {
        this.isLoadingFiles = false;
        this.showToast('error', err?.error?.message || 'Erreur serveur');
      },
    });
  }

  // ============================================
  // DIALOG ACTIONS
  // ============================================

  close(): void {
    const hasUnsavedChanges =
      (this.editForm.dirty && !this.pricesSaved) ||
      (this.selectedFiles.length > 0 && !this.filesSaved);

    const hasSuccess = this.pricesSaved || this.filesSaved;

    if (hasUnsavedChanges) {
      if (confirm('Des modifications non sauvegardées seront perdues. Continuer ?')) {
        this.dialogRef.close({ success: hasSuccess });
      }
    } else {
      this.dialogRef.close({ success: hasSuccess });
    }
  }

  private markFormTouched(): void {
    Object.keys(this.editForm.controls).forEach((key) => {
      const control = this.editForm.get(key);
      control?.markAsTouched();

      if (control instanceof FormArray) {
        control.controls.forEach((group) => {
          Object.keys((group as FormGroup).controls).forEach((subKey) => {
            group.get(subKey)?.markAsTouched();
          });
        });
      }
    });
  }

  private showToast(type: 'success' | 'error', message: string): void {
    this.toast = { show: true, type, message };
    setTimeout(() => (this.toast.show = false), 3000);
  }
}
