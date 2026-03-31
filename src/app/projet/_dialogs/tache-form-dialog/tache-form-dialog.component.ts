import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import {
  Tache,
  StatutTache,
  PrioriteTache,
  STATUT_TACHE_LABELS,
  PRIORITE_TACHE_LABELS,
} from '../../_models/projet.model';

export interface TacheDialogData {
  projetId: number;
  tache?: Tache;
  parentId?: number;
}

@Component({
  selector: 'app-tache-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatIconModule,
  ],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <h2>{{ getTitle() }}</h2>
        <button class="close-btn" (click)="onCancel()">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <form [formGroup]="form" (ngSubmit)="onSubmit()">
        <div class="dialog-content">
          <div class="form-group">
            <label>Libellé de la tâche <span class="required">*</span></label>
            <input
              type="text"
              formControlName="libelle"
              placeholder="Ex: Préparer la documentation"
              [class.error]="form.get('libelle')?.invalid && form.get('libelle')?.touched" />
            <span class="error-text" *ngIf="form.get('libelle')?.hasError('required') && form.get('libelle')?.touched">
              Le libellé est requis
            </span>
          </div>

          <div class="form-group">
            <label>Description</label>
            <textarea
              formControlName="description"
              rows="3"
              placeholder="Décrivez cette tâche..."></textarea>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Priorité</label>
              <select formControlName="priorite">
                <option *ngFor="let p of prioriteOptions" [value]="p.value">
                  {{ p.label }}
                </option>
              </select>
            </div>

            <div class="form-group">
              <label>Statut</label>
              <select formControlName="statut">
                <option *ngFor="let s of statutOptions" [value]="s.value">
                  {{ s.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Date d'échéance</label>
              <input type="date" formControlName="dateEcheance" />
            </div>

            <div class="form-group">
              <label>Temps estimé (heures)</label>
              <input
                type="number"
                formControlName="tempsEstime"
                min="0"
                step="0.5"
                placeholder="Ex: 4" />
            </div>
          </div>

          <div class="form-group">
            <label>Assigner à</label>
            <select formControlName="assigneAId">
              <option value="">Non assigné</option>
              <option *ngFor="let user of users" [value]="user.id">
                {{ user.name }}
              </option>
            </select>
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
            {{ isEdit ? 'Mettre à jour' : 'Ajouter' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .dialog-container {
      min-width: 480px;

      @media (max-width: 520px) {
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
        font-size: 18px;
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
export class TacheFormDialogComponent {
  form: FormGroup;
  isEdit: boolean;
  isSubmitting = false;

  // Mock users for assignment
  users = [
    { id: 1, name: 'Mamadou Diallo' },
    { id: 2, name: 'Aissatou Barry' },
    { id: 3, name: 'Ibrahima Sow' },
    { id: 4, name: 'Fatoumata Camara' },
  ];

  statutOptions = Object.entries(STATUT_TACHE_LABELS).map(([value, label]) => ({
    value: value as StatutTache,
    label,
  }));

  prioriteOptions = Object.entries(PRIORITE_TACHE_LABELS).map(([value, label]) => ({
    value: value as PrioriteTache,
    label,
  }));

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<TacheFormDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: TacheDialogData
  ) {
    this.isEdit = !!data.tache;

    this.form = this.fb.group({
      libelle: [data.tache?.libelle || '', Validators.required],
      description: [data.tache?.description || ''],
      priorite: [data.tache?.priorite || 'moyenne'],
      statut: [data.tache?.statut || 'a_faire'],
      dateEcheance: [this.formatDateForInput(data.tache?.dateEcheance)],
      tempsEstime: [data.tache?.tempsEstime || null],
      assigneAId: [data.tache?.assigneA?.id || ''],
    });
  }

  getTitle(): string {
    if (this.data.parentId) {
      return this.isEdit ? 'Modifier la sous-tâche' : 'Nouvelle sous-tâche';
    }
    return this.isEdit ? 'Modifier la tâche' : 'Nouvelle tâche';
  }

  private formatDateForInput(date?: Date | string): string {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  onSubmit(): void {
    if (this.form.invalid) return;

    this.isSubmitting = true;

    const formValue = this.form.value;

    // Map assigneAId to assigneA object
    if (formValue.assigneAId) {
      const user = this.users.find(u => u.id === +formValue.assigneAId);
      formValue.assigneA = user;
    }
    delete formValue.assigneAId;

    setTimeout(() => {
      this.dialogRef.close(formValue);
    }, 300);
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}
