import { Component, Inject } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

@Component({
  selector: 'app-add-type-sanctions',
  imports: [SHARED_IMPORTS],
  templateUrl: './add-type-sanctions.component.html',
  styleUrl: './add-type-sanctions.component.scss',
})
export class AddTypeSanctionsComponent {
  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddTypeSanctionsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.fb.group({
      libelle: [data?.libelle || '', Validators.required],
      nature: [data?.nature ?? 0, Validators.required], // 0 par défaut
      description: [data?.description || ''],
    });
  }

  onCancel() {
    this.dialogRef.close();
  }

  onSave() {
    if (this.form.valid) {
      this.dialogRef.close(this.form.value);
    } else {
      this.form.markAllAsTouched();
    }
  }
}
