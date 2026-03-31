import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';

interface Employee {
  id: number;
  nom: string;
  prenom: string;
  telephone: string;
  photo?: string;
  code_employee?: string;
  departement?: { libelle: string };
  selected?: boolean;
}

@Component({
  selector: 'app-send-sms',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
  ],
  templateUrl: './send-sms.component.html',
  styleUrls: ['./send-sms.component.scss'],
})
export class SendSmsComponent implements OnInit {
  // Employees
  employees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  searchTerm = '';
  isLoading = true;
  isSending = false;

  // SMS Form
  smsTitle = '';
  smsContent = '';
  maxCharacters = 160;

  // Selection
  selectAll = false;

  defaultPhoto = 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQke85O3xQPfUuATygB-kvhAZh7JY2oGxrLdJjtpBcZjJVx65RwhdqpUpni0q5T9S608mE&usqp=CAU';

  constructor(
    private dialogRef: MatDialogRef<SendSmsComponent>,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.loadEmployees();
  }

  loadEmployees(): void {
    this.isLoading = true;
    this.service.getall('rh', 'employees', true).subscribe({
      next: (res: any) => {
        this.employees = (res.data || []).map((emp: any) => ({
          ...emp,
          selected: false,
        }));
        this.applyFilter();
        this.isLoading = false;
      },
      error: () => {
        this.toastr.error('Erreur lors du chargement des employés');
        this.isLoading = false;
      },
    });
  }

  filterEmployees(): void {
    this.applyFilter();
    this.updateSelectAllState();
  }

  applyFilter(): void {
    const term = this.searchTerm.toLowerCase().trim();
    if (!term) {
      // Return references to original objects, not copies
      this.filteredEmployees = this.employees;
    } else {
      // Filter returns references to original objects
      this.filteredEmployees = this.employees.filter(
        (emp) =>
          emp.nom?.toLowerCase().includes(term) ||
          emp.prenom?.toLowerCase().includes(term) ||
          emp.telephone?.includes(term) ||
          emp.code_employee?.toLowerCase().includes(term) ||
          emp.departement?.libelle?.toLowerCase().includes(term)
      );
    }
  }

  toggleEmployee(employee: Employee): void {
    // Find the original employee in the main array and toggle
    const original = this.employees.find((e) => e.id === employee.id);
    if (original) {
      original.selected = !original.selected;
    }
    this.updateSelectAllState();
  }

  toggleSelectAll(): void {
    // Toggle based on current state
    const allSelected = this.filteredEmployees.length > 0 &&
                        this.filteredEmployees.every((emp) => emp.selected);
    const newState = !allSelected;

    // Update only filtered employees
    this.filteredEmployees.forEach((emp) => {
      emp.selected = newState;
    });

    this.selectAll = newState;
  }

  updateSelectAllState(): void {
    if (this.filteredEmployees.length === 0) {
      this.selectAll = false;
    } else {
      this.selectAll = this.filteredEmployees.every((e) => e.selected);
    }
  }

  get selectedEmployees(): Employee[] {
    return this.employees.filter((e) => e.selected);
  }

  get selectedCount(): number {
    return this.selectedEmployees.length;
  }

  get charactersRemaining(): number {
    return this.maxCharacters - this.smsContent.length;
  }

  get isFormValid(): boolean {
    return (
      this.selectedCount > 0 &&
      this.smsTitle.trim().length > 0 &&
      this.smsContent.trim().length > 0 &&
      this.smsContent.length <= this.maxCharacters
    );
  }

  sendSms(): void {
    if (!this.isFormValid) return;

    this.isSending = true;

    const payload = {
      title: this.smsTitle.trim(),
      content: this.smsContent.trim(),
      contacts: this.selectedEmployees.map((e) => e.id),
    };

    this.service.create('rh', 'notifications', payload, true).subscribe({
      next: () => {
        this.toastr.success(`SMS envoyé à ${this.selectedCount} employé(s)`);
        this.dialogRef.close(true);
      },
      error: () => {
        this.toastr.error("Erreur lors de l'envoi du SMS");
        this.isSending = false;
      },
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  trackByEmployeeId(index: number, employee: Employee): number {
    return employee.id;
  }
}
