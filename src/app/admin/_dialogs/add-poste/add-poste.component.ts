import { Component, Inject } from '@angular/core';
import { FormGroup, FormBuilder, Validators, FormArray } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

@Component({
  selector: 'app-add-poste',
  imports: [SHARED_IMPORTS],
  templateUrl: './add-poste.component.html',
  styleUrl: './add-poste.component.scss',
})
export class AddPosteComponent {
  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddPosteComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.fb.group({
      libelle: [data?.libelle || '', Validators.required],
      description: [data?.description || ''],
      tasks: this.fb.array([]),
    });
  }

  get tasks(): FormArray {
    return this.form.get('tasks') as FormArray;
  }

  // ➕ Ajouter un champ de tâche avec libelle + description
  addTask() {
    const taskGroup = this.fb.group({
      libelle: ['', Validators.required],
      description: [''],
    });
    this.tasks.push(taskGroup);
  }

  // ❌ Supprimer une tâche
  removeTask(index: number) {
    this.tasks.removeAt(index);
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
