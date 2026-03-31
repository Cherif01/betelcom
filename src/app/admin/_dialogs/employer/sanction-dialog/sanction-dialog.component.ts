import { Component, OnInit, Inject } from '@angular/core';
import { FormGroup, FormBuilder, Validators, FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate } from '@angular/animations';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';

interface Employee {
  id: number;
  code_employee: string;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  photo?: string;
  fonction?: { libelle: string };
  departement?: { libelle: string };
}

interface TypeSanction {
  id: number;
  libelle: string;
  nature: number; // 1 = avec période, autre = sans période
}

@Component({
  selector: 'app-sanction-dialog',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './sanction-dialog.component.html',
  styleUrl: './sanction-dialog.component.scss',
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(20px)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'translateX(0)' }))
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ opacity: 0, transform: 'translateX(-20px)' }))
      ])
    ]),
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease-out', style({ opacity: 1 }))
      ])
    ])
  ]
})
export class SanctionDialogComponent implements OnInit {
  // Étapes
  currentStep = 1;
  totalSteps = 2;

  // Données
  allEmployees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  searchControl = new FormControl('');

  // Employé sélectionné
  selectedEmployee: Employee | null = null;

  // Types de sanctions
  typeSanctions: TypeSanction[] = [];

  // Formulaire
  form!: FormGroup;
  loadingEmployees = false;
  submitting = false;

  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private toastr: ToastrService,
    private dialogRef: MatDialogRef<SanctionDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { employee?: Employee }
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadEmployees();
    this.loadTypeSanctions();

    // Filtrage de recherche
    this.searchControl.valueChanges.subscribe(value => {
      this.filterEmployees(value || '');
    });

    // Si un employé est passé en paramètre, le sélectionner directement
    if (this.data?.employee) {
      this.selectedEmployee = this.data.employee;
      this.form.patchValue({ employee_id: this.data.employee.id });
      this.currentStep = 2;
    }
  }

  initForm(): void {
    this.form = this.fb.group({
      employee_id: [null, Validators.required],
      type_sanction_id: [null, Validators.required],
      motif: ['', [Validators.required, Validators.minLength(3)]],
      date_debut: [null],
      date_fin: [null],
    });
  }

  loadEmployees(): void {
    this.loadingEmployees = true;
    this.service.getall('rh', 'employees').subscribe({
      next: (res: any) => {
        this.allEmployees = Array.isArray(res) ? res : res?.data ?? [];
        this.filteredEmployees = [...this.allEmployees];
        this.loadingEmployees = false;
      },
      error: (err) => {
        console.error('Erreur chargement employés', err);
        this.toastr.error('Erreur chargement employés');
        this.loadingEmployees = false;
      },
    });
  }

  loadTypeSanctions(): void {
    this.service.getall('settings', 'type-sanctions').subscribe({
      next: (res: any) => {
        this.typeSanctions = Array.isArray(res) ? res : res?.data ?? [];
      },
      error: (err) => {
        console.error('Erreur chargement types sanctions', err);
        this.toastr.error('Erreur chargement types de sanctions');
      },
    });
  }

  filterEmployees(searchTerm: string): void {
    const term = searchTerm.toLowerCase().trim();
    if (!term) {
      this.filteredEmployees = [...this.allEmployees];
      return;
    }

    this.filteredEmployees = this.allEmployees.filter(emp =>
      emp.prenom?.toLowerCase().includes(term) ||
      emp.nom?.toLowerCase().includes(term) ||
      emp.code_employee?.toLowerCase().includes(term) ||
      emp.email?.toLowerCase().includes(term)
    );
  }

  selectEmployee(employee: Employee): void {
    this.selectedEmployee = employee;
    this.form.patchValue({ employee_id: employee.id });
  }

  isEmployeeSelected(employee: Employee): boolean {
    return this.selectedEmployee?.id === employee.id;
  }

  getInitials(employee: Employee): string {
    return `${employee.prenom?.charAt(0) || ''}${employee.nom?.charAt(0) || ''}`.toUpperCase();
  }

  // Navigation
  nextStep(): void {
    if (this.currentStep === 1 && this.selectedEmployee) {
      this.currentStep = 2;
    }
  }

  previousStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  // Vérifie si la sanction choisie nécessite des dates
  needsDates(): boolean {
    const ts = this.typeSanctions.find(t => t.id === this.form.value.type_sanction_id);
    return ts?.nature === 1;
  }

  // Récupérer le type de sanction sélectionné
  getSelectedTypeSanction(): TypeSanction | undefined {
    return this.typeSanctions.find(t => t.id === this.form.value.type_sanction_id);
  }

  // Calcul du nombre de jours
  calculateDays(): number {
    const start = this.form.get('date_debut')?.value;
    const end = this.form.get('date_fin')?.value;
    if (start && end) {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const diffTime = endDate.getTime() - startDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays > 0 ? diffDays : 0;
    }
    return 0;
  }

  formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);
    return `${d.getFullYear()}-${month}-${day}`;
  }

  // Validation du formulaire
  isFormValid(): boolean {
    const baseValid = this.form.get('employee_id')?.valid &&
                      this.form.get('type_sanction_id')?.valid &&
                      this.form.get('motif')?.valid;

    if (this.needsDates()) {
      return !!(baseValid &&
               this.form.get('date_debut')?.value &&
               this.form.get('date_fin')?.value);
    }

    return !!baseValid;
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (!this.isFormValid() || this.submitting) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting = true;

    const payload: any = {
      ...this.form.value,
    };

    // Si pas de dates nécessaires, supprimer
    if (!this.needsDates()) {
      delete payload.date_debut;
      delete payload.date_fin;
    } else {
      payload.date_debut = this.formatDate(this.form.value.date_debut);
      payload.date_fin = this.formatDate(this.form.value.date_fin);
    }

    this.service.create('rh', 'sanctions', payload).subscribe({
      next: (res) => {
        this.toastr.success('Sanction enregistrée avec succès');
        this.dialogRef.close(res);
        this.submitting = false;
      },
      error: (err) => {
        console.error('Erreur enregistrement sanction', err);
        this.toastr.error(err.error?.message || 'Erreur lors de l\'enregistrement');
        this.submitting = false;
      },
    });
  }
}
