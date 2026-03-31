import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormControl, AbstractControl, ValidationErrors } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate } from '@angular/animations';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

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
  date_embauche?: string;
}

@Component({
  selector: 'app-add-conger',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './add-conger.component.html',
  styleUrl: './add-conger.component.scss',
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
export class AddCongerComponent implements OnInit {
  // Étapes
  currentStep = 1;
  totalSteps = 2;

  // Données
  allEmployees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  searchControl = new FormControl('');

  // Employé sélectionné
  selectedEmployee: Employee | null = null;

  // Types de congés
  typesConge = [
    { value: 'Congé annuel', icon: 'event', color: '#4caf50' },
    { value: 'Maladie', icon: 'local_hospital', color: '#f44336' },
    { value: 'Maternité', icon: 'pregnant_woman', color: '#e91e63' },
    { value: 'Paternité', icon: 'child_friendly', color: '#2196f3' },
    { value: 'Sans solde', icon: 'money_off', color: '#ff9800' },
    { value: 'Exceptionnel', icon: 'star', color: '#9c27b0' },
    { value: 'Formation', icon: 'school', color: '#00bcd4' },
  ];

  statuts = [
    { value: 'en attente', label: 'En attente', icon: 'hourglass_empty', color: '#ff9800' },
    { value: 'valider', label: 'Validé', icon: 'check_circle', color: '#4caf50' },
    { value: 'refuser', label: 'Refusé', icon: 'cancel', color: '#f44336' },
  ];

  // Formulaire
  congeForm!: FormGroup;
  loading = false;
  loadingEmployees = false;
  submitting = false;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    public dialogRef: MatDialogRef<AddCongerComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { employee?: Employee }
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadEmployees();

    // Filtrage de recherche
    this.searchControl.valueChanges.subscribe(value => {
      this.filterEmployees(value || '');
    });

    // Si un employé est passé en paramètre, le sélectionner directement
    if (this.data?.employee) {
      this.selectedEmployee = this.data.employee;
      this.congeForm.patchValue({ employee_id: this.data.employee.id });
      this.currentStep = 2;
    }
  }

  initForm(): void {
    const today = new Date().toISOString().split('T')[0];

    this.congeForm = this.fb.group({
      employee_id: [null, Validators.required],
      type_holiday: ['Congé annuel', Validators.required],
      date_debut: [today, Validators.required],
      date_fin: [null, Validators.required],
      commentaire: [''],
      status_holiday: ['en attente', Validators.required],
    }, { validators: this.dateRangeValidator });
  }

  loadEmployees(): void {
    this.loadingEmployees = true;
    this.api.getall('rh', 'employees').subscribe({
      next: (res) => {
        this.allEmployees = Array.isArray(res) ? res : res?.data ?? [];
        this.filteredEmployees = [...this.allEmployees];
        this.loadingEmployees = false;
      },
      error: () => {
        this.toastr.error('Erreur chargement employés');
        this.loadingEmployees = false;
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
    this.congeForm.patchValue({ employee_id: employee.id });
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

  // Validation dates
  private dateRangeValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('date_debut')?.value;
    const end = group.get('date_fin')?.value;
    if (start && end && new Date(start) > new Date(end)) {
      return { dateRange: true };
    }
    return null;
  }

  get dateRangeError(): boolean {
    return !!this.congeForm.errors?.['dateRange'];
  }

  // Calcul du nombre de jours
  calculateDays(): number {
    const start = this.congeForm.get('date_debut')?.value;
    const end = this.congeForm.get('date_fin')?.value;
    if (start && end) {
      const startDate = new Date(start);
      const endDate = new Date(end);
      const diffTime = endDate.getTime() - startDate.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return diffDays > 0 ? diffDays : 0;
    }
    return 0;
  }

  // Format date
  private formatDate(date: string | Date | null): string | null {
    if (!date) return null;
    const d = new Date(date);
    const year = d.getFullYear();
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);
    return `${year}-${month}-${day}`;
  }

  // Soumission
  onSubmit(): void {
    if (this.congeForm.valid && !this.submitting) {
      this.submitting = true;
      const raw = this.congeForm.value;

      const payload = {
        ...raw,
        date_debut: this.formatDate(raw.date_debut),
        date_fin: this.formatDate(raw.date_fin),
      };

      this.api.create('rh', 'holidays', payload).subscribe({
        next: (res) => {
          this.toastr.success('Congé enregistré avec succès');
          this.dialogRef.close(res);
          this.submitting = false;
        },
        error: (err) => {
          this.toastr.error(err.error?.message || 'Erreur lors de l\'enregistrement');
          this.submitting = false;
        },
      });
    } else {
      this.congeForm.markAllAsTouched();
    }
  }

  close(): void {
    this.dialogRef.close();
  }

  getTypeIcon(type: string): string {
    return this.typesConge.find(t => t.value === type)?.icon || 'event';
  }

  getTypeColor(type: string): string {
    return this.typesConge.find(t => t.value === type)?.color || '#4caf50';
  }
}
