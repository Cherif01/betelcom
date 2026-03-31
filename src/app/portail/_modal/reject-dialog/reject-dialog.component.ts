// reject-dialog.component.ts
import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

@Component({
  selector: 'app-reject-dialog',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './reject-dialog.component.html',
  styleUrl: './reject-dialog.component.scss',
})
export class RejectDialogComponent implements OnInit {
  rejectForm!: FormGroup;
  isSubmitting = false;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<RejectDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { demande: any }
  ) {}

  ngOnInit(): void {
    this.initForm();
  }

  private initForm(): void {
    this.rejectForm = this.fb.group({
      motif: [
        '',
        [
          Validators.required,
          Validators.minLength(10),
          Validators.maxLength(500),
        ],
      ],
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSubmit(): void {
    if (this.rejectForm.invalid) {
      this.rejectForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const result = {
      motif: this.rejectForm.value.motif.trim(),
    };

    this.dialogRef.close(result);
  }

  get motifControl() {
    return this.rejectForm.get('motif');
  }

  get motifLength(): number {
    return this.rejectForm.get('motif')?.value?.length || 0;
  }

  get hasError(): boolean {
    return this.motifControl
      ? this.motifControl.invalid && this.motifControl.touched
      : false;
  }
}
