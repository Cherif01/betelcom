import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate } from '@angular/animations';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-upload-document',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './upload-document.component.html',
  styleUrl: './upload-document.component.scss',
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(-10px)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ opacity: 0, transform: 'translateY(-10px)' }))
      ])
    ]),
    trigger('scaleIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'scale(0.9)' }),
        animate('250ms ease-out', style({ opacity: 1, transform: 'scale(1)' }))
      ])
    ])
  ]
})
export class UploadDocumentComponent implements OnInit {
  archiveForm!: FormGroup;
  selectedFile: File | null = null;
  uploading = false;
  dragOver = false;

  // Formats acceptés
  acceptedFormats = '.pdf,.doc,.docx,.jpg,.jpeg,.png';
  maxFileSize = 5048 * 1024; // 5048KB (~5MB)

  // Types de documents prédéfinis
  documentTypes = [
    'Contrat',
    'Avenant',
    'Attestation',
    'Certificat',
    'Diplôme',
    'CV',
    'Lettre',
    'Pièce d\'identité',
    'Autre'
  ];

  constructor(
    public dialogRef: MatDialogRef<UploadDocumentComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { employeeId: number; employeeName: string },
    private fb: FormBuilder,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.initForm();
  }

  initForm(): void {
    this.archiveForm = this.fb.group({
      type: [''],
      title: ['', [Validators.maxLength(255)]],
      description: ['']
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.processFile(file);
    }
    event.target.value = '';
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = false;

    if (event.dataTransfer?.files.length) {
      this.processFile(event.dataTransfer.files[0]);
    }
  }

  processFile(file: File): void {
    if (!file) return;

    // Vérifier la taille
    if (file.size > this.maxFileSize) {
      this.toastr.error(`Le fichier dépasse la taille max (5MB)`);
      return;
    }

    // Vérifier le format
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!this.acceptedFormats.includes(extension)) {
      this.toastr.error(`Format non accepté. Utilisez: PDF, DOC, DOCX, JPG, PNG`);
      return;
    }

    this.selectedFile = file;
  }

  removeFile(): void {
    this.selectedFile = null;
  }

  getFileIcon(file: File): string {
    const ext = file.name.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf': return 'picture_as_pdf';
      case 'doc':
      case 'docx': return 'description';
      case 'jpg':
      case 'jpeg':
      case 'png': return 'image';
      default: return 'insert_drive_file';
    }
  }

  getFileIconClass(file: File): string {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') return 'pdf';
    if (['jpg', 'jpeg', 'png'].includes(ext || '')) return 'image';
    if (['doc', 'docx'].includes(ext || '')) return 'word';
    return '';
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  getInitials(name: string): string {
    return name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || '';
  }

  onSubmit(): void {
    if (!this.selectedFile) {
      this.toastr.warning('Veuillez sélectionner un fichier');
      return;
    }

    this.uploading = true;

    const formData = new FormData();
    formData.append('employee_id', this.data.employeeId.toString());
    formData.append('file', this.selectedFile);

    // Ajouter les champs optionnels
    const formValues = this.archiveForm.value;
    if (formValues.type) {
      formData.append('type', formValues.type);
    }
    if (formValues.title) {
      formData.append('title', formValues.title);
    }
    if (formValues.description) {
      formData.append('description', formValues.description);
    }

    this.service.create('rh', 'employees-archives', formData).subscribe({
      next: (res) => {
        this.uploading = false;
        this.toastr.success('Document archivé avec succès');
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.uploading = false;
        this.toastr.error(err.error?.message || 'Erreur lors de l\'archivage');
      },
    });
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
