import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from '../../../shared/services/toastr.service';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { StockService } from '../../_services/stock.service';
import { Fournisseur, ApiResponse, isApiSuccess } from '../../_services/stock.models';

@Component({
  selector: 'app-fournisseurs',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './fournisseurs.component.html',
  styleUrl: './fournisseurs.component.scss'
})
export class FournisseursComponent implements OnInit {
  fournisseurs: Fournisseur[] = [];
  filteredFournisseurs: Fournisseur[] = [];
  loading = false;
  showForm = false;
  isEditMode = false;
  selectedFournisseur: Fournisseur | null = null;
  searchTerm = '';

  fournisseurForm: FormGroup;
  selectedAvatar: File | null = null;
  avatarPreview: string | null = null;

  constructor(
    private stockService: StockService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.fournisseurForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(255)]],
      email: ['', [Validators.email, Validators.maxLength(255)]],
      telephone: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      ville: ['', Validators.maxLength(255)],
      pays: ['', Validators.maxLength(255)],
      adresse: ['', Validators.maxLength(500)]
    });
  }

  ngOnInit(): void {
    this.loadFournisseurs();
  }

  loadFournisseurs(): void {
    this.loading = true;
    this.stockService.getFournisseurs().subscribe({
      next: (res: ApiResponse<Fournisseur[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.fournisseurs = res.data;
          this.filterFournisseurs();
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des fournisseurs');
      }
    });
  }

  filterFournisseurs(): void {
    this.filteredFournisseurs = this.fournisseurs.filter(f =>
      !this.searchTerm ||
      f.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      (f.telephone && f.telephone.includes(this.searchTerm)) ||
      (f.email && f.email.toLowerCase().includes(this.searchTerm.toLowerCase()))
    );
  }

  onSearch(): void {
    this.filterFournisseurs();
  }

  openForm(): void {
    this.showForm = true;
    this.isEditMode = false;
    this.selectedFournisseur = null;
    this.fournisseurForm.reset();
    this.selectedAvatar = null;
    this.avatarPreview = null;
  }

  closeForm(): void {
    this.showForm = false;
    this.fournisseurForm.reset();
    this.selectedAvatar = null;
    this.avatarPreview = null;
  }

  editFournisseur(fournisseur: Fournisseur): void {
    this.showForm = true;
    this.isEditMode = true;
    this.selectedFournisseur = fournisseur;
    this.avatarPreview = fournisseur.avatar;
    this.fournisseurForm.patchValue(fournisseur);
  }

  onAvatarSelect(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedAvatar = file;
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.avatarPreview = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  removeAvatar(): void {
    this.selectedAvatar = null;
    this.avatarPreview = this.isEditMode && this.selectedFournisseur ? this.selectedFournisseur.avatar : null;
  }

  saveFournisseur(): void {
    if (this.fournisseurForm.invalid) {
      this.showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const formData = new FormData();
    Object.keys(this.fournisseurForm.value).forEach(key => {
      const value = this.fournisseurForm.value[key];
      if (value !== null && value !== '') {
        formData.append(key, value);
      }
    });

    if (this.selectedAvatar) {
      formData.append('avatar', this.selectedAvatar);
    }

    this.loading = true;
    const request = this.isEditMode && this.selectedFournisseur
      ? this.stockService.updateFournisseur(this.selectedFournisseur.id, formData)
      : this.stockService.createFournisseur(formData);

    request.subscribe({
      next: (res: ApiResponse<Fournisseur>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadFournisseurs();
          this.closeForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteFournisseur(fournisseur: Fournisseur): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de fournisseur',
        message: `Voulez-vous vraiment supprimer le fournisseur "${fournisseur.name}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteFournisseur(fournisseur.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadFournisseurs();
            }
          },
          error: (err) => {
            this.loading = false;
            this.showError(err.error?.message || 'Erreur lors de la suppression');
          }
        });
      }
    });
  }

  toggleStatus(fournisseur: Fournisseur): void {
    this.stockService.switchFournisseurStatus(fournisseur.id).subscribe({
      next: (res: ApiResponse<Fournisseur>) => {
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadFournisseurs();
        }
      },
      error: () => this.showError('Erreur lors du changement de statut')
    });
  }

  showSuccess(message: string): void {
    this.toastr.success(message);
  }

  showError(message: string): void {
    this.toastr.error(message);
  }
}
