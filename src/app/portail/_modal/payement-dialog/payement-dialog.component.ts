import { Component, Inject } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface TypeStats {
  type: string;
  count: number;
  montant: number;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-payement-dialog',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './payement-dialog.component.html',
  styleUrl: './payement-dialog.component.scss',
})
export class PayementDialogComponent {
  paiementForm!: FormGroup;
  isLoading = false;
  selectedFile: File | null = null;
  filePreview: string | null = null;
  isDragging = false;

  demandes: any[] = [];
  totalMontant = 0;
  statsByType: TypeStats[] = [];

  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private dialogRef: MatDialogRef<PayementDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {}

  ngOnInit(): void {
    this.demandes = this.data?.demandes || [];
    this.statsByType = this.data?.statsByType || [];
    this.calculateTotal();
    this.initForm();

    // Si pas de stats par type passées, les calculer
    if (this.statsByType.length === 0) {
      this.calculateStatsByType();
    }
  }

  private initForm(): void {
    this.paiementForm = this.fb.group({
      reference: ['', [Validators.required, Validators.minLength(3)]],
      description: [''],
      montant: [this.totalMontant, [Validators.required, Validators.min(0)]],
    });
  }

  private calculateTotal(): void {
    this.totalMontant = this.demandes.reduce(
      (sum, d) => sum + this.getMontant(d),
      0,
    );
  }

  /**
   * Récupère le montant d'une demande (gère les différents noms de champs)
   */
  getMontant(demande: any): number {
    const value = demande.total_brut || demande.montant_total || demande.montant || 0;
    return Number(value) || 0;
  }

  /**
   * Calcule les stats par type si non fournies
   */
  private calculateStatsByType(): void {
    const typeMap = new Map<string, { count: number; montant: number }>();

    this.demandes.forEach((d) => {
      const type = d.type_demande || 'AUTRE';
      const montant = this.getMontant(d);

      if (typeMap.has(type)) {
        const existing = typeMap.get(type)!;
        existing.count++;
        existing.montant += montant;
      } else {
        typeMap.set(type, { count: 1, montant: montant });
      }
    });

    this.statsByType = Array.from(typeMap.entries()).map(([type, data]) => ({
      type,
      count: data.count,
      montant: data.montant,
      icon: this.getTypeIcon(type),
      color: this.getTypeColor(type),
    }));
  }

  /**
   * Retourne l'icône selon le type
   */
  getTypeIcon(type: string): string {
    const icons: { [key: string]: string } = {
      ACHAT: 'shopping_cart',
      REQUISITION: 'request_quote',
      MISSION: 'flight_takeoff',
      FOURNITURE: 'inventory_2',
      SERVICE: 'engineering',
      MAINTENANCE: 'build',
      AUTRE: 'category',
    };
    return icons[type?.toUpperCase()] || 'receipt_long';
  }

  /**
   * Retourne la couleur selon le type
   */
  getTypeColor(type: string): string {
    const colors: { [key: string]: string } = {
      ACHAT: '#3b82f6',
      REQUISITION: '#f59e0b',
      MISSION: '#8b5cf6',
      FOURNITURE: '#10b981',
      SERVICE: '#ec4899',
      MAINTENANCE: '#6366f1',
      AUTRE: '#6b7280',
    };
    return colors[type?.toUpperCase()] || '#64748b';
  }

  /**
   * Retourne le label lisible du type
   */
  getTypeLabel(type: string): string {
    const labels: { [key: string]: string } = {
      ACHAT: 'Achat',
      REQUISITION: 'Réquisition',
      MISSION: 'Mission',
      FOURNITURE: 'Fourniture',
      SERVICE: 'Service',
      MAINTENANCE: 'Maintenance',
      AUTRE: 'Autre',
    };
    return labels[type?.toUpperCase()] || type || 'N/A';
  }

  // ============================================
  // GESTION FICHIER
  // ============================================

  onFileSelect(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      this.handleFile(file);
    }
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

    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.handleFile(file);
    }
  }

  private handleFile(file: File): void {
    // Vérifier le type de fichier
    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'application/pdf',
    ];
    if (!allowedTypes.includes(file.type)) {
      this.toastr.error('Format non supporté. Utilisez JPG, PNG ou PDF');
      return;
    }

    // Vérifier la taille (max 10 Mo)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      this.toastr.error('Le fichier ne doit pas dépasser 10 Mo');
      return;
    }

    this.selectedFile = file;

    // Créer un aperçu pour les images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.filePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      this.filePreview = null;
    }

    this.toastr.success(`Fichier "${file.name}" ajouté`);
  }

  removeFile(): void {
    this.selectedFile = null;
    this.filePreview = null;
  }

  getFileIcon(file: File): string {
    if (file.type.includes('pdf')) return 'picture_as_pdf';
    if (file.type.includes('image')) return 'image';
    return 'insert_drive_file';
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  // ============================================
  // SOUMISSION
  // ============================================

  submitPaiement(): void {
    if (this.paiementForm.invalid) {
      Object.keys(this.paiementForm.controls).forEach((key) => {
        this.paiementForm.get(key)?.markAsTouched();
      });
      this.toastr.warning('Veuillez remplir tous les champs obligatoires');
      return;
    }

    if (!this.selectedFile) {
      this.toastr.warning('Veuillez joindre le chèque (image ou PDF)');
      return;
    }

    this.isLoading = true;

    const formData = new FormData();
    formData.append('reference', this.paiementForm.value.reference);
    formData.append('description', this.paiementForm.value.description || '');
    formData.append('montant', this.paiementForm.value.montant.toString());
    formData.append('cheque', this.selectedFile);

    // Ajouter les IDs des demandes en tant qu'entiers individuels
    this.demandes.forEach((demande, index) => {
      formData.append(`demandes[${index}]`, demande.id.toString());
    });

    // Debug: afficher ce qui est envoyé
    console.log(
      'Demandes envoyées:',
      this.demandes.map((d) => d.id),
    );

    this.service.create('portail', 'demande-payments', formData).subscribe({
      next: (res: any) => {
        this.isLoading = false;
        if (res.status === 1) {
          this.toastr.success('Paiement enregistré avec succès');
          this.dialogRef.close({ success: true });
        } else {
          this.toastr.error(res.message || "Erreur lors de l'enregistrement");
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Erreur paiement:', err);
        console.error('Détails erreur:', err?.error);
        this.toastr.error(err?.error?.message || 'Erreur serveur');
      },
    });
  }

  close(): void {
    if (this.paiementForm.dirty || this.selectedFile) {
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

  // ============================================
  // UTILITAIRES
  // ============================================

  formatMontant(montant: number): string {
    return new Intl.NumberFormat('fr-FR').format(montant || 0) + ' GNF';
  }
}
