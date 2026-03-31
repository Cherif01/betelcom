import { Component, Inject } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-statut-emploie',
  imports: [SHARED_IMPORTS],
  templateUrl: './statut-emploie.component.html',
  styleUrl: './statut-emploie.component.scss',
})
export class StatutEmploieComponent {
  form: FormGroup;
  statuts = ['Actif', 'Inactif'];

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<StatutEmploieComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.fb.group({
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
