import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import {
  Projet,
  TypeProjet,
  TYPE_PROJET_LABELS,
} from '../../_models/projet.model';

@Component({
  selector: 'app-projet-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
  ],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <h2>{{ isEdit ? 'Modifier le projet' : 'Nouveau projet' }}</h2>
        <button class="close-btn" (click)="onCancel()">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <form [formGroup]="form" (ngSubmit)="onSubmit()">
        <div class="dialog-content">
          <div class="form-group">
            <label>Libellé du projet <span class="required">*</span></label>
            <input
              type="text"
              formControlName="libelle"
              placeholder="Ex: Migration infrastructure cloud"
              [class.error]="form.get('libelle')?.invalid && form.get('libelle')?.touched" />
            <span class="error-text" *ngIf="form.get('libelle')?.hasError('required') && form.get('libelle')?.touched">
              Le libellé est requis
            </span>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Type de projet <span class="required">*</span></label>
              <select formControlName="type">
                <option value="">Sélectionner un type</option>
                <option *ngFor="let type of typeOptions" [value]="type.value">
                  {{ type.label }}
                </option>
              </select>
            </div>

            <div class="form-group">
              <label>Budget (GNF)</label>
              <input
                type="number"
                formControlName="budget"
                placeholder="0" />
            </div>
          </div>

          <div class="form-group">
            <label>Description</label>
            <textarea
              formControlName="description"
              rows="3"
              placeholder="Décrivez le projet..."></textarea>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Date de début <span class="required">*</span></label>
              <input
                type="date"
                formControlName="dateDebut"
                [class.error]="form.get('dateDebut')?.invalid && form.get('dateDebut')?.touched" />
            </div>

            <div class="form-group">
              <label>Date de fin <span class="required">*</span></label>
              <input
                type="date"
                formControlName="dateFin"
                [class.error]="form.get('dateFin')?.invalid && form.get('dateFin')?.touched" />
            </div>
          </div>

          <div class="form-info" *ngIf="form.errors?.['dateRange']">
            <mat-icon>warning</mat-icon>
            <span>La date de fin doit être postérieure à la date de début</span>
          </div>
        </div>

        <div class="dialog-actions">
          <button type="button" class="btn-secondary" (click)="onCancel()">
            Annuler
          </button>
          <button
            type="submit"
            class="btn-primary"
            [disabled]="form.invalid || isSubmitting">
            <mat-icon *ngIf="isSubmitting">sync</mat-icon>
            {{ isEdit ? 'Mettre à jour' : 'Créer le projet' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .dialog-container {
      min-width: 500px;

      @media (max-width: 600px) {
        min-width: auto;
      }
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px 24px;
      border-bottom: 1px solid #e2e8f0;

      h2 {
        margin: 0;
        font-size: 20px;
        font-weight: 600;
        color: #1a202c;
      }

      .close-btn {
        width: 36px;
        height: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        border-radius: 8px;
        cursor: pointer;

        mat-icon {
          color: #718096;
        }

        &:hover {
          background: #f7fafc;
        }
      }
    }

    .dialog-content {
      padding: 24px;
      max-height: 60vh;
      overflow-y: auto;
    }

    .form-group {
      margin-bottom: 20px;

      label {
        display: block;
        margin-bottom: 8px;
        font-size: 14px;
        font-weight: 500;
        color: #4a5568;

        .required {
          color: #ef4444;
        }
      }

      input, select, textarea {
        width: 100%;
        padding: 12px 16px;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        font-size: 14px;
        color: #1a202c;
        background: #fff;
        transition: all 0.2s ease;
        box-sizing: border-box;

        &:focus {
          outline: none;
          border-color: #667eea;
          box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
        }

        &.error {
          border-color: #ef4444;
        }

        &::placeholder {
          color: #a0aec0;
        }
      }

      textarea {
        resize: vertical;
        min-height: 80px;
      }

      .error-text {
        display: block;
        margin-top: 6px;
        font-size: 12px;
        color: #ef4444;
      }
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;

      @media (max-width: 500px) {
        grid-template-columns: 1fr;
      }
    }

    .form-info {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 16px;
      background: #fef3c7;
      border-radius: 10px;
      font-size: 13px;
      color: #92400e;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      padding: 20px 24px;
      border-top: 1px solid #e2e8f0;
      background: #f7fafc;

      .btn-secondary {
        padding: 12px 24px;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 500;
        color: #4a5568;
        cursor: pointer;
        transition: all 0.2s ease;

        &:hover {
          background: #f7fafc;
          border-color: #cbd5e0;
        }
      }

      .btn-primary {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 12px 24px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border: none;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 600;
        color: #fff;
        cursor: pointer;
        transition: all 0.2s ease;

        &:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        &:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          animation: spin 1s linear infinite;
        }
      }
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `],
})
export class ProjetFormDialogComponent {
  form: FormGroup;
  isEdit: boolean;
  isSubmitting = false;

  typeOptions = Object.entries(TYPE_PROJET_LABELS).map(([value, label]) => ({
    value: value as TypeProjet,
    label,
  }));

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<ProjetFormDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { projet?: Projet }
  ) {
    this.isEdit = !!data?.projet;

    this.form = this.fb.group({
      libelle: [data?.projet?.libelle || '', Validators.required],
      type: [data?.projet?.type || '', Validators.required],
      description: [data?.projet?.description || ''],
      budget: [data?.projet?.budget || null],
      dateDebut: [this.formatDateForInput(data?.projet?.dateDebut) || '', Validators.required],
      dateFin: [this.formatDateForInput(data?.projet?.dateFin) || '', Validators.required],
    }, { validators: this.dateRangeValidator });
  }

  private formatDateForInput(date?: Date | string): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  private dateRangeValidator(group: FormGroup): { [key: string]: boolean } | null {
    const dateDebut = group.get('dateDebut')?.value;
    const dateFin = group.get('dateFin')?.value;

    if (dateDebut && dateFin) {
      const start = new Date(dateDebut);
      const end = new Date(dateFin);
      if (end < start) {
        return { dateRange: true };
      }
    }
    return null;
  }

  onSubmit(): void {
    if (this.form.invalid) return;

    this.isSubmitting = true;

    // Simuler un délai
    setTimeout(() => {
      this.dialogRef.close(this.form.value);
    }, 500);
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}
