import { Component, Inject, OnInit } from '@angular/core';
import { Validators, FormBuilder, FormGroup } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface CategoryFormation {
  id: number;
  name: string;
  description: string | null;
  status: number;
}

@Component({
  selector: 'app-trainings',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './trainings.component.html',
  styleUrl: './trainings.component.scss',
})
export class TrainingsComponent implements OnInit {
  form!: FormGroup;
  categories: CategoryFormation[] = [];
  loadingCategories = false;
  saving = false;

  // Options de statut
  statusOptions = [
    { value: 'en attente', label: 'En attente' },
    { value: 'encours', label: 'En cours' },
    { value: 'terminer', label: 'Terminée' },
    { value: 'annuler', label: 'Annulée' },
  ];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<TrainingsComponent>,
    private service: PublicServiceService,
    private toastr: ToastrService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadCategories();

    // Pré-remplir le formulaire en mode édition
    if (this.data) {
      this.form.patchValue({
        code_formation: this.data.code_formation || '',
        category_id: this.data.category?.id || this.data.category_id || null,
        libelle: this.data.libelle || '',
        description: this.data.description || '',
        date_debut: this.data.date_debut ? new Date(this.data.date_debut) : null,
        date_fin: this.data.date_fin ? new Date(this.data.date_fin) : null,
        status: this.data.status || 'en attente',
      });
    }
  }

  initForm(): void {
    this.form = this.fb.group({
      code_formation: ['', [Validators.minLength(3)]],
      category_id: [null, Validators.required],
      libelle: ['', Validators.required],
      description: [''],
      date_debut: [null],
      date_fin: [null],
      status: ['en attente'],
    });
  }

  loadCategories(): void {
    this.loadingCategories = true;
    this.service.getall('settings', 'category-formations').subscribe({
      next: (res) => {
        const allCategories = Array.isArray(res) ? res : res?.data ?? [];
        // Filtrer uniquement les catégories actives
        this.categories = allCategories.filter((c: CategoryFormation) => c.status === 1);
        this.loadingCategories = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des catégories');
        this.loadingCategories = false;
      },
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;

    const payload = {
      ...this.form.value,
      date_debut: this.formatDate(this.form.value.date_debut),
      date_fin: this.formatDate(this.form.value.date_fin),
    };

    if (this.data) {
      // Mode édition
      this.service.updateByURL('gestion', 'formations', this.data.id, payload).subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success(res.message || 'Formation modifiée avec succès');
            this.dialogRef.close(true);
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
      this.service.create('gestion', 'formations', payload).subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success(res.message || 'Formation créée avec succès');
            this.dialogRef.close(true);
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

  private formatDate(date: any): string | null {
    if (!date) return null;
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  close(): void {
    this.dialogRef.close();
  }
}
