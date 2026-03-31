import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-service-autoriser',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './service-autoriser.component.html',
  styleUrl: './service-autoriser.component.scss',
})
export class ServiceAutoriserComponent {
  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private dialogRef: MatDialogRef<ServiceAutoriserComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  _Service: any = [];
  serviceForm!: FormGroup;
  ngOnInit(): void {
    // ✔ fb est maintenant initialisé → aucune erreur
    this.serviceForm = this.fb.group({
      reference: [this.generateRef()],
      libelle: ['', Validators.required],
      description: [''],
    });

    //
    this.service.getall('settings', 'services').subscribe((res) => {
      this._Service = res.data;
    });
  }

  generateRef() {
    return 'SRV-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  close() {
    this.dialogRef.close();
  }

  submit() {
    if (this.serviceForm.invalid) {
      this.serviceForm.markAllAsTouched();
      return;
    }

    this.dialogRef.close(this.serviceForm.value);
  }
}
