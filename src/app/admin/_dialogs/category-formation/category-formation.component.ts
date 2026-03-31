import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface CategoryFormation {
  id: number;
  name: string;
  description: string | null;
  status: number;
  created_at?: string;
}

@Component({
  selector: 'app-category-formation',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './category-formation.component.html',
  styleUrls: ['./category-formation.component.scss'],
})
export class CategoryFormationComponent implements OnInit {
  categories: CategoryFormation[] = [];
  loading = false;
  saving = false;

  // Mode: 'list' ou 'form'
  mode: 'list' | 'form' = 'list';
  editingCategory: CategoryFormation | null = null;

  form!: FormGroup;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    public dialogRef: MatDialogRef<CategoryFormationComponent>
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadCategories();
  }

  initForm(): void {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(160)]],
      description: [''],
    });
  }

  loadCategories(): void {
    this.loading = true;
    this.api.getall('settings', 'category-formations').subscribe({
      next: (res) => {
        this.categories = Array.isArray(res) ? res : res?.data ?? [];
        this.loading = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des catégories');
        this.loading = false;
      },
    });
  }

  // Ouvrir le formulaire pour ajouter
  openAddForm(): void {
    this.editingCategory = null;
    this.form.reset();
    this.mode = 'form';
  }

  // Ouvrir le formulaire pour éditer
  openEditForm(category: CategoryFormation): void {
    this.editingCategory = category;
    this.form.patchValue({
      name: category.name,
      description: category.description || '',
    });
    this.mode = 'form';
  }

  // Retour à la liste
  backToList(): void {
    this.mode = 'list';
    this.editingCategory = null;
    this.form.reset();
  }

  // Sauvegarder (créer ou modifier)
  saveCategory(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    const payload = this.form.value;

    if (this.editingCategory) {
      // Mode édition
      this.api.updateByURL('settings', 'category-formations', this.editingCategory.id, payload).subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success(res.message || 'Catégorie modifiée avec succès');
            this.loadCategories();
            this.backToList();
          } else {
            this.toastr.error(res.message || 'Erreur lors de la modification');
          }
          this.saving = false;
        },
        error: (err) => {
          this.toastr.error(err.error?.message || 'Erreur lors de la modification');
          this.saving = false;
        },
      });
    } else {
      // Mode création
      this.api.create('settings', 'category-formations', payload).subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success(res.message || 'Catégorie créée avec succès');
            this.loadCategories();
            this.backToList();
          } else {
            this.toastr.error(res.message || 'Erreur lors de la création');
          }
          this.saving = false;
        },
        error: (err) => {
          this.toastr.error(err.error?.message || 'Erreur lors de la création');
          this.saving = false;
        },
      });
    }
  }

  // Activer/Désactiver une catégorie
  toggleStatus(category: CategoryFormation): void {
    this.api.updateByURL('settings', 'category-formations/status', category.id, {}).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success(res.message || 'Statut modifié avec succès');
          this.loadCategories();
        } else {
          this.toastr.error(res.message || 'Erreur lors du changement de statut');
        }
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors du changement de statut');
      },
    });
  }

  // Supprimer une catégorie
  deleteCategory(category: CategoryFormation): void {
    if (!confirm(`Voulez-vous vraiment supprimer la catégorie "${category.name}" ?`)) {
      return;
    }

    this.api.delete('settings', 'category-formations', category.id).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success(res.message || 'Catégorie supprimée avec succès');
          this.loadCategories();
        } else {
          this.toastr.error(res.message || 'Erreur lors de la suppression');
        }
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de la suppression');
      },
    });
  }

  close(): void {
    this.dialogRef.close();
  }
}
