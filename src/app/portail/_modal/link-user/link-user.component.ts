import { Component, Inject, OnInit, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-link-user',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './link-user.component.html',
  styleUrl: './link-user.component.scss',
})
export class LinkUserComponent implements OnInit {
  affectationForm!: FormGroup;
  _Service: any[] = [];
  UserListe: any[] = [];
  loading = false;
  saving = false;

  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private dialogRef: MatDialogRef<LinkUserComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadData();
  }

  get isEditMode(): boolean {
    return !!this.data?.affectation?.id;
  }

  private initForm(): void {
    const affectation = this.data?.affectation;

    this.affectationForm = this.fb.group({
      service_id: [affectation?.service?.id || affectation?.service_id || '', Validators.required],
      user_id: [affectation?.user?.id || affectation?.user_id || '', Validators.required],
    });

    // En mode édition, désactiver le champ utilisateur
    if (this.isEditMode) {
      this.affectationForm.get('user_id')?.disable();
    }
  }

  private loadData(): void {
    this.loading = true;

    // Charger les utilisateurs
    this.service.getall('settings', 'users').subscribe({
      next: (res) => {
        this.UserListe = res.data || [];
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des utilisateurs');
      },
    });

    // Charger les services
    this.service.getall('settings', 'services').subscribe({
      next: (res) => {
        this._Service = res.data || [];
        this.loading = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des services');
        this.loading = false;
      },
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  submit(): void {
    if (this.affectationForm.invalid) {
      this.affectationForm.markAllAsTouched();
      return;
    }

    this.saving = true;

    // Récupérer les valeurs (getRawValue pour inclure les champs désactivés)
    const formValue = this.affectationForm.getRawValue();

    if (this.isEditMode) {
      // Mode modification
      const payload = {
        ...formValue,
        _method: 'PUT',
      };

      this.service.update('settings', 'user-services', payload, this.data.affectation.id).subscribe({
        next: (response: any) => {
          this.saving = false;
          if (response.status === 1) {
            this.toastr.success(response.message || 'Affectation modifiée avec succès', 'Succès');
            this.dialogRef.close({ success: true, data: response.data });
          } else {
            this.toastr.error(response.message || 'Erreur lors de la modification', 'Erreur');
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastr.error(err.error?.message || 'Erreur lors de la modification', 'Erreur');
        },
      });
    } else {
      // Mode création
      this.service.create('settings', 'user-services', formValue).subscribe({
        next: (response: any) => {
          this.saving = false;
          if (response.status === 1) {
            this.toastr.success(response.message || 'Affectation créée avec succès', 'Succès');
            this.dialogRef.close({ success: true, data: response.data });
          } else {
            this.toastr.error(response.message || 'Erreur lors de la création', 'Erreur');
          }
        },
        error: (err) => {
          this.saving = false;
          this.toastr.error(err.error?.message || 'Erreur lors de la création', 'Erreur');
        },
      });
    }
  }
}
