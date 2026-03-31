import { Component, Inject } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

@Component({
  selector: 'app-add-departement',
  imports: [SHARED_IMPORTS],
  templateUrl: './add-departement.component.html',
  styleUrl: './add-departement.component.scss',
})
export class AddDepartementComponent {
  form: FormGroup;
  statuts = ['Actif', 'Inactif'];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddDepartementComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.fb.group({
      reference: [data?.reference || ''],
      libelle: [data?.libelle || '', Validators.required],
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
