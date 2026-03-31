import { Component, Inject, OnInit, Optional } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-add-user',
  imports: [SHARED_IMPORTS],
  templateUrl: './add-user.component.html',
  styleUrl: './add-user.component.scss',
})
export class AddUserComponent implements OnInit {
  form: FormGroup;
  selectedFile: File | null = null;
  imagePreview: string | null = null;
  hidePassword = true;

  // Liste des rôles chargés depuis l'API
  roles: any[] = [];
  loadingRoles = true;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddUserComponent>,
    private api: PublicServiceService,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    const user = data?.user;
    const isEdit = !!user?.id;

    // Extraire role_id depuis roleUser.id
    const roleId = user?.roleUser?.id || user?.role_id || '';

    this.form = this.fb.group({
      name: [user?.name || '', [Validators.required, Validators.minLength(3)]],
      telephone: [
        user?.telephone || '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]+$/),
          Validators.minLength(9),
          Validators.maxLength(30),
        ],
      ],
      adresse: [user?.adresse || ''],
      email: [user?.email || '', [Validators.required, Validators.email]],
      role_id: [roleId, Validators.required],
      password: ['', isEdit ? [] : [Validators.required, Validators.minLength(6)]],
      password_confirmation: ['', isEdit ? [] : [Validators.required]],
    });
  }

  ngOnInit(): void {
    this.loadRoles();

    // Charger l'image existante en mode édition
    if (this.data?.user?.image) {
      this.imagePreview = this.data.user.image;
    }
  }

  loadRoles(): void {
    this.loadingRoles = true;
    this.api.getall('access', 'roles').subscribe({
      next: (res: any) => {
        this.roles = res.data || [];
        this.loadingRoles = false;
      },
      error: () => {
        this.roles = [];
        this.loadingRoles = false;
      },
    });
  }

  get isEditMode(): boolean {
    return !!this.data?.user?.id;
  }

  onFileChange(event: any): void {
    if (event.target.files.length > 0) {
      const file = event.target.files[0];

      // Vérifier la taille (max 1Mo)
      if (file.size > 1024 * 1024) {
        return;
      }

      this.selectedFile = file;

      // Créer l'aperçu de l'image
      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.imagePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  removeImage(): void {
    this.selectedFile = null;
    this.imagePreview = null;
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (this.form.valid) {
      const formData = new FormData();

      // Pour Laravel: simuler PUT avec POST + _method
      if (this.isEditMode) {
        formData.append('_method', 'PUT');
        formData.append('id', this.data.user.id.toString());
      }

      Object.keys(this.form.value).forEach((key) => {
        if (this.form.value[key] !== null && this.form.value[key] !== '') {
          formData.append(key, this.form.value[key]);
        }
      });

      if (this.selectedFile) {
        formData.append('image', this.selectedFile);
      }

      this.dialogRef.close(formData);
    }
  }
}
