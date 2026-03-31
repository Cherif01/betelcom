import { Component, Inject } from '@angular/core';
import { FormGroup, FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';

export interface DepartMotifDialogData {
  employeeName: string;
  currentTime: string;
}

export interface DepartMotifDialogResult {
  motif: string;
  motifDetail?: string;
}

@Component({
  selector: 'app-depart-motif-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSelectModule,
  ],
  templateUrl: './depart-motif-dialog.component.html',
  styleUrl: './depart-motif-dialog.component.scss',
})
export class DepartMotifDialogComponent {
  form: FormGroup;

  motifOptions = [
    { value: 'rdv_medical', label: 'Rendez-vous médical' },
    { value: 'urgence_familiale', label: 'Urgence familiale' },
    { value: 'autorisation', label: 'Autorisation de sortie' },
    { value: 'mission', label: 'Mission extérieure' },
    { value: 'autre', label: 'Autre (préciser)' },
  ];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<DepartMotifDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: DepartMotifDialogData
  ) {
    this.form = this.fb.group({
      motif: ['', Validators.required],
      motifDetail: [''],
    });

    // Watch for 'autre' selection to require detail
    this.form.get('motif')?.valueChanges.subscribe((value) => {
      const detailControl = this.form.get('motifDetail');
      if (value === 'autre') {
        detailControl?.setValidators([Validators.required]);
      } else {
        detailControl?.clearValidators();
      }
      detailControl?.updateValueAndValidity();
    });
  }

  isAutreSelected(): boolean {
    return this.form.get('motif')?.value === 'autre';
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onConfirm(): void {
    if (this.form.valid) {
      const result: DepartMotifDialogResult = {
        motif: this.form.get('motif')?.value,
        motifDetail: this.form.get('motifDetail')?.value,
      };
      this.dialogRef.close(result);
    } else {
      this.form.markAllAsTouched();
    }
  }

  getMotifLabel(value: string): string {
    const option = this.motifOptions.find((o) => o.value === value);
    return option ? option.label : value;
  }
}
