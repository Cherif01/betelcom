import { Component, Inject } from '@angular/core';
import {
  FormGroup,
  FormBuilder,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-add-project',
  imports: [SHARED_IMPORTS],
  templateUrl: './add-project.component.html',
  styleUrl: './add-project.component.scss',
})
export class AddProjectComponent {
  form: FormGroup;

  statuts = ['en attente', 'encours', 'terminer', 'annuler'];

  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private dialogRef: MatDialogRef<AddProjectComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.fb.group(
      {
        code_project: [null, [Validators.minLength(3)]],
        libelle: ['', [Validators.required, Validators.minLength(3)]],
        description: [''],
        date_debut: [null],
        date_fin: [null],
        status: ['en attente'],
      },
      { validators: this.dateRangeValidator }
    );
  }

  private dateRangeValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('date_debut')?.value as Date | null;
    const end = group.get('date_fin')?.value as Date | null;
    if (start && end && start > end) {
      return { dateRange: true };
    }
    return null;
  }

  get dateRangeError(): boolean {
    return !!this.form.errors?.['dateRange'];
  }

  private formatDate(date: Date | null): string | null {
    if (!date) return null;
    const d = new Date(date);
    return `${d.getFullYear()}-${('0' + (d.getMonth() + 1)).slice(-2)}-${(
      '0' + d.getDate()
    ).slice(-2)}`;
  }

  onCancel(): void {
    this.dialogRef.close();
  }
  onSave() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = {
      ...this.form.value,
      date_debut: this.formatDate(this.form.value.date_debut),
      date_fin: this.formatDate(this.form.value.date_fin),
    };

    if (this.data) {
      // Mode édition
      this.service
        .update('gestion', 'projects', this.data.id, payload)
        .subscribe({
          next: () => this.dialogRef.close(true),
          error: (err) => console.error('Erreur update projet', err),
        });
    } else {
      // Mode création
      this.service.create('gestion', 'projects', payload).subscribe({
        next: () => this.dialogRef.close(true),
        error: (err) => console.error('Erreur création projet', err),
      });
    }
  }

  close() {
    this.dialogRef.close();
  }
}
