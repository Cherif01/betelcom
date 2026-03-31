import { Component, OnInit, Inject, Optional } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';

@Component({
  selector: 'app-add-employer',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './add-employer.component.html',
  styleUrls: ['./add-employer.component.scss'],
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(15px)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ]),
    trigger('staggerIn', [
      transition(':enter', [
        query('.form-field', [
          style({ opacity: 0, transform: 'translateY(10px)' }),
          stagger(50, [
            animate('250ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
          ])
        ], { optional: true })
      ])
    ]),
    trigger('photoAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'scale(0.8)' }),
        animate('400ms cubic-bezier(0.34, 1.56, 0.64, 1)', style({ opacity: 1, transform: 'scale(1)' }))
      ])
    ])
  ]
})
export class AddEmployerComponent implements OnInit {
  employeForm: FormGroup;
  photoPreview: string | ArrayBuffer | null = null;
  submitting = false;
  isEditMode = false;
  employeeId: number | null = null;
  originalPhoto: string | null = null;
  photoChanged = false;

  listeDepartement: any[] = [];
  listeFonction: any[] = [];
  listeStatut: any[] = [];

  genres = [
    { value: 'M', label: 'Masculin', icon: 'male' },
    { value: 'F', label: 'Féminin', icon: 'female' }
  ];

  situationsMatrimoniales = [
    { value: 'Célibataire', label: 'Célibataire' },
    { value: 'Marié(e)', label: 'Marié(e)' },
    { value: 'Divorcé(e)', label: 'Divorcé(e)' },
    { value: 'Veuf(ve)', label: 'Veuf(ve)' }
  ];

  etats = [
    { value: 'En service', label: 'En service' },
    { value: 'En congé', label: 'En congé' },
    { value: 'En mission', label: 'En mission' },
    { value: 'En retraite', label: 'En retraite' },
    { value: 'Suspendu', label: 'Suspendu' }
  ];

  mobilites = [
    { value: 'Totale', label: 'Totale - Aucune restriction' },
    { value: 'Normal', label: 'Normal' },
    { value: 'Partielle', label: 'Partielle - Restrictions légères' },
    { value: 'Réduite', label: 'Réduite - Limitations modérées' },
    { value: 'Handicap moteur', label: 'Handicap moteur' },
    { value: 'Handicap visuel', label: 'Handicap visuel' },
    { value: 'Handicap auditif', label: 'Handicap auditif' },
    { value: 'Handicap psychique', label: 'Handicap psychique' },
    { value: 'Maladie chronique', label: 'Maladie chronique' },
    { value: 'Temporaire', label: 'Incapacité temporaire' },
    { value: 'Travail adapté', label: 'Travail adapté requis' },
    { value: 'Inapte terrain', label: 'Inapte au travail de terrain' }
  ];

  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private dialogRef: MatDialogRef<AddEmployerComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.employeForm = this.fb.group({
      code_employee: [''],
      nom: ['', Validators.required],
      prenom: ['', Validators.required],
      telephone: ['', [Validators.minLength(9), Validators.maxLength(30)]],
      email: ['', [Validators.email]],
      genre: ['M'],
      date_naissance: [''],
      departement_id: [''],
      fonction_id: [''],
      status_emplois_id: [''],
      situation_matrimoniale: [''],
      nationality: ['Guinéenne'],
      mobility: [''],
      pays: ['Guinée'],
      ville: [''],
      date_embauche: [''],
      etat: ['En service'],
      photo: [null],
    });

    // Check if edit mode
    if (this.data?.employee) {
      this.isEditMode = true;
      this.employeeId = this.data.employee.id;
    }
  }

  ngOnInit(): void {
    this.loadSelectOptions();

    // Load employee data if edit mode
    if (this.isEditMode && this.data?.employee) {
      this.loadEmployeeData(this.data.employee);
    }
  }

  loadEmployeeData(employee: any): void {
    // Get the first department and function IDs if they exist
    const departementId = employee.departements?.[0]?.departement?.id || '';
    const fonctionId = employee.fonctions?.[0]?.fonction?.id || '';

    this.employeForm.patchValue({
      code_employee: employee.code_employee || '',
      nom: employee.nom || '',
      prenom: employee.prenom || '',
      telephone: employee.telephone || '',
      email: employee.email || '',
      genre: employee.genre || 'M',
      date_naissance: employee.date_naissance || '',
      departement_id: departementId,
      fonction_id: fonctionId,
      status_emplois_id: employee.status_emplois_id || '',
      situation_matrimoniale: employee.situation_matrimoniale || '',
      nationality: employee.nationality || 'Guinéenne',
      mobility: employee.mobility || '',
      pays: employee.pays || 'Guinée',
      ville: employee.ville || '',
      date_embauche: employee.date_embauche || '',
      etat: employee.etat || 'En service',
    });

    // Load photo preview if exists
    if (employee.photo) {
      this.photoPreview = employee.photo;
      this.originalPhoto = employee.photo;
    }
  }

  loadSelectOptions(): void {
    this.service.getall('settings', 'departements').subscribe((res: any) => {
      this.listeDepartement = res.data || [];
    });
    this.service.getall('settings', 'fonctions').subscribe((res: any) => {
      this.listeFonction = res.data || [];
    });
    this.service.getall('settings', 'status-emplois').subscribe((res: any) => {
      this.listeStatut = res.data || [];
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => (this.photoPreview = reader.result);
      reader.readAsDataURL(file);
      this.employeForm.patchValue({ photo: file });
      this.photoChanged = true;
    }
  }

  removePhoto(): void {
    this.photoPreview = null;
    this.employeForm.patchValue({ photo: null });
    this.photoChanged = true;
  }

  getInitials(): string {
    const nom = this.employeForm.get('nom')?.value || '';
    const prenom = this.employeForm.get('prenom')?.value || '';
    return `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase() || 'NE';
  }

  saveEmploye(): void {
    if (this.employeForm.invalid || this.submitting) return;

    this.submitting = true;
    const formValue = this.employeForm.value;

    if (this.isEditMode) {
      this.updateEmploye(formValue);
    } else {
      this.createEmploye(formValue);
    }
  }

  createEmploye(formValue: any): void {
    const formData = new FormData();

    Object.keys(formValue).forEach((key) => {
      if (key === 'photo' && formValue[key]) {
        formData.append('photo', formValue[key]);
      } else if (formValue[key] !== null && formValue[key] !== '') {
        formData.append(key, formValue[key]);
      }
    });

    this.service.create('rh', 'employees', formData).subscribe({
      next: (res) => {
        this.toastr.success('Employé créé avec succès');
        this.dialogRef.close(res);
        this.submitting = false;
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de la création');
        this.submitting = false;
      },
    });
  }

  updateEmploye(formValue: any): void {
    const formData = new FormData();

    // Pour Laravel: simuler PUT avec POST + _method
    formData.append('_method', 'PUT');

    // Champs à exclure en mode modification (gérés ailleurs)
    const excludedFields = ['status_emplois_id', 'etat'];

    Object.keys(formValue).forEach((key) => {
      // Ignorer les champs exclus
      if (excludedFields.includes(key)) return;

      if (key === 'photo') {
        // Ajouter la photo seulement si elle a changé
        if (this.photoChanged && formValue[key]) {
          formData.append('photo', formValue[key]);
        }
      } else if (formValue[key] !== null && formValue[key] !== '') {
        formData.append(key, formValue[key]);
      }
    });

    // Utiliser POST avec _method: PUT pour envoyer le FormData
    this.service.create('rh', `employees/${this.employeeId}`, formData).subscribe({
      next: (res: any) => {
        this.toastr.success('Employé modifié avec succès');
        this.dialogRef.close(res);
        this.submitting = false;
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de la modification');
        this.submitting = false;
      },
    });
  }

  close(): void {
    this.dialogRef.close();
  }
}
