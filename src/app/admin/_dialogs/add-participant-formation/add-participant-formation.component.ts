import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormControl, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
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
  direction?: { libelle: string };
}

@Component({
  selector: 'app-add-participant-formation',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './add-participant-formation.component.html',
  styleUrls: ['./add-participant-formation.component.scss'],
})
export class AddParticipantFormationComponent implements OnInit {
  form!: FormGroup;
  employees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  loadingEmployees = false;
  saving = false;

  searchControl = new FormControl('');
  selectedEmployee: Employee | null = null;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    public dialogRef: MatDialogRef<AddParticipantFormationComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { formation: any; existingParticipantIds: number[] }
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadEmployees();

    // Filtrage de recherche
    this.searchControl.valueChanges.subscribe(value => {
      this.filterEmployees(value || '');
    });
  }

  initForm(): void {
    this.form = this.fb.group({
      employee_id: [null, Validators.required],
      formation_id: [this.data.formation.id, Validators.required],
      commentaire: [''],
    });
  }

  loadEmployees(): void {
    this.loadingEmployees = true;
    this.api.getall('rh', 'employees').subscribe({
      next: (res) => {
        const allEmployees = Array.isArray(res) ? res : res?.data ?? [];
        // Exclure les employés déjà participants
        this.employees = allEmployees.filter(
          (emp: Employee) => !this.data.existingParticipantIds?.includes(emp.id)
        );
        this.filteredEmployees = [...this.employees];
        this.loadingEmployees = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des employés');
        this.loadingEmployees = false;
      },
    });
  }

  filterEmployees(searchTerm: string): void {
    const term = searchTerm.toLowerCase().trim();
    if (!term) {
      this.filteredEmployees = [...this.employees];
      return;
    }
    this.filteredEmployees = this.employees.filter(emp =>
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

  isSelected(employee: Employee): boolean {
    return this.selectedEmployee?.id === employee.id;
  }

  getInitials(employee: Employee): string {
    const first = employee.prenom?.charAt(0) || '';
    const last = employee.nom?.charAt(0) || '';
    return (first + last).toUpperCase();
  }

  save(): void {
    if (this.form.invalid) {
      this.toastr.warning('Veuillez sélectionner un employé');
      return;
    }

    this.saving = true;
    const payload = this.form.value;

    this.api.create('gestion', 'employees-formations', payload).subscribe({
      next: (res: any) => {
        if (res.status === 1) {
          this.toastr.success(res.message || 'Participant ajouté avec succès');
          this.dialogRef.close(true);
        } else {
          this.toastr.error(res.message || 'Erreur lors de l\'ajout');
        }
        this.saving = false;
      },
      error: (err) => {
        this.toastr.error(err.error?.message || 'Erreur lors de l\'ajout');
        this.saving = false;
      },
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }
}
