import { Component, Inject, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormGroup, FormBuilder, Validators, FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { trigger, transition, style, animate } from '@angular/animations';

interface Employee {
  id: number;
  code_employee: string;
  prenom: string;
  nom: string;
  photo?: string;
  fonction?: { libelle: string };
  departement?: { libelle: string };
}

@Component({
  selector: 'app-add-permission',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './add-permission.component.html',
  styleUrl: './add-permission.component.scss',
  animations: [
    trigger('fadeSlide', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate('250ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class AddPermissionComponent implements OnInit {
  commissionForm: FormGroup;
  searchControl = new FormControl('');

  allEmployees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  selectedEmployee: Employee | null = null;

  submitting = false;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddPermissionComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { employees: Employee[] }
  ) {
    this.commissionForm = this.fb.group({
      employee_id: [null, Validators.required],
      heure_depart: [this.getCurrentTime(), Validators.required],
      temps_prevu: [null, Validators.required],
      motif: ['', Validators.required],
    });
  }

  ngOnInit(): void {
    this.allEmployees = this.data.employees || [];
    this.filteredEmployees = [...this.allEmployees];

    this.searchControl.valueChanges.subscribe(value => {
      this.filterEmployees(value || '');
    });
  }

  getCurrentTime(): string {
    const now = new Date();
    return now.toTimeString().slice(0, 5);
  }

  filterEmployees(term: string): void {
    const search = term.toLowerCase().trim();
    if (!search) {
      this.filteredEmployees = [...this.allEmployees];
      return;
    }
    this.filteredEmployees = this.allEmployees.filter(emp =>
      emp.prenom?.toLowerCase().includes(search) ||
      emp.nom?.toLowerCase().includes(search) ||
      emp.code_employee?.toLowerCase().includes(search)
    );
  }

  selectEmployee(emp: Employee): void {
    this.selectedEmployee = emp;
    this.commissionForm.patchValue({ employee_id: emp.id });
  }

  isSelected(emp: Employee): boolean {
    return this.selectedEmployee?.id === emp.id;
  }

  getInitials(emp: Employee): string {
    return `${emp.prenom?.charAt(0) || ''}${emp.nom?.charAt(0) || ''}`.toUpperCase();
  }

  clearSelection(): void {
    this.selectedEmployee = null;
    this.commissionForm.patchValue({ employee_id: null });
  }

  submit(): void {
    if (this.commissionForm.valid && !this.submitting) {
      this.submitting = true;
      this.dialogRef.close(this.commissionForm.value);
    } else {
      this.commissionForm.markAllAsTouched();
    }
  }

  close(): void {
    this.dialogRef.close();
  }
}
