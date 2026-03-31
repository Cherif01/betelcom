import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormControl } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate } from '@angular/animations';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormatNumberDirective } from '../../directives/format-number.directive';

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
  latestContrat?: {
    id: number;
    status_contrat: number;
    libelle: string;
    date_debut: string;
    date_fin: string;
    jours: number;
  };
}

@Component({
  selector: 'app-new-contrat',
  standalone: true,
  imports: [SHARED_IMPORTS, FormatNumberDirective],
  templateUrl: './new-contrat.component.html',
  styleUrls: ['./new-contrat.component.scss'],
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
export class NewContratComponent implements OnInit {
  // Étapes
  currentStep = 1;
  totalSteps = 2;

  // Données
  allEmployees: Employee[] = [];
  eligibleEmployees: Employee[] = [];
  filteredEmployees: Employee[] = [];
  statusEmplois: any[] = [];
  contratsParents: any[] = [];

  // Employé sélectionné
  selectedEmployee: Employee | null = null;
  searchControl = new FormControl('');

  // Type de contrat: 'new' ou 'renew'
  contractType: 'new' | 'renew' = 'new';

  // Mode édition
  editMode = false;
  editContratId: number | null = null;

  // Formulaire
  contratForm!: FormGroup;
  loading = false;
  loadingEmployees = false;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    public dialogRef: MatDialogRef<NewContratComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { employee?: Employee; editMode?: boolean; contrat?: any }
  ) {}

  ngOnInit(): void {
    this.initForm();
    this.loadEmployees();
    this.loadStatusEmplois();
    this.loadContratsParents();

    // Filtrage de recherche
    this.searchControl.valueChanges.subscribe(value => {
      this.filterEmployees(value || '');
    });

    // Mode édition
    if (this.data?.editMode && this.data?.contrat) {
      this.editMode = true;
      const contrat = this.data.contrat;

      // Récupérer l'ID du contrat (peut être directement .id ou dans un sous-objet)
      this.editContratId = contrat.id || contrat.contrat_id || contrat.employee_contrat_id;
      console.log('Edit mode - Contrat data:', contrat);
      console.log('Edit mode - Contrat ID:', this.editContratId);

      this.selectedEmployee = this.data.employee || null;
      this.currentStep = 2;

      // Trouver l'ID du status_emplois à partir du libellé si nécessaire
      const statusEmploisId = contrat.status_emplois_id || contrat.status_emplois?.id;

      // Pré-remplir le formulaire avec les données du contrat existant
      this.contratForm.patchValue({
        employee_id: this.data.employee?.id,
        status_emplois_id: statusEmploisId,
        lieu_affectation: contrat.lieu_affectation || '',
        date_debut: contrat.date_debut ? contrat.date_debut.split('T')[0] : '',
        date_fin: contrat.date_fin ? contrat.date_fin.split('T')[0] : null,
        salaire_base: contrat.salaire_base,
        parent_id: contrat.parent_id || null,
        commentaire: contrat.commentaire || '',
      });
    }
    // Si un employé est passé en paramètre (mode création/renouvellement)
    else if (this.data?.employee) {
      this.selectedEmployee = this.data.employee;
      this.contratForm.patchValue({ employee_id: this.data.employee.id });
      this.currentStep = 2;
    }
  }

  initForm(): void {
    // Date du jour au format YYYY-MM-DD pour l'input date
    const today = new Date().toISOString().split('T')[0];

    this.contratForm = this.fb.group({
      employee_id: [null, Validators.required],
      status_emplois_id: [null, Validators.required],
      lieu_affectation: [''],
      date_debut: [today, Validators.required],
      date_fin: [null, Validators.required],
      salaire_base: [null],
      parent_id: [null],
      commentaire: [''],
    });
  }

  loadEmployees(): void {
    this.loadingEmployees = true;
    this.api.getall('rh', 'employees').subscribe({
      next: (res) => {
        this.allEmployees = Array.isArray(res) ? res : res?.data ?? [];
        // Afficher tous les employés (pas de filtre)
        this.eligibleEmployees = [...this.allEmployees];
        this.filteredEmployees = [...this.eligibleEmployees];
        this.loadingEmployees = false;
      },
      error: () => {
        this.toastr.error('Erreur chargement employés');
        this.loadingEmployees = false;
      },
    });
  }

  // Vérifie si l'employé a un contrat actif (non sélectionnable)
  hasActiveContract(employee: Employee): boolean {
    return employee.latestContrat?.status_contrat === 1 && (employee.latestContrat?.jours ?? 0) > 0;
  }

  // Vérifie si l'employé peut être sélectionné
  canSelectEmployee(employee: Employee): boolean {
    // Peut être sélectionné si: pas de contrat, contrat expiré, ou contrat dépassé (jours <= 0)
    return !employee.latestContrat ||
           employee.latestContrat.status_contrat === 0 ||
           (employee.latestContrat.jours ?? 0) <= 0;
  }

  loadStatusEmplois(): void {
    this.api.getall('settings', 'status-emplois').subscribe({
      next: (res) => {
        this.statusEmplois = Array.isArray(res) ? res : res?.data ?? [];

        // Si en mode édition, s'assurer que le type de contrat est sélectionné après chargement
        if (this.editMode && this.data?.contrat) {
          const contrat = this.data.contrat;
          // Chercher l'ID par différentes méthodes
          let statusId = contrat.status_emplois_id || contrat.status_emplois?.id;

          // Si on a le libellé mais pas l'ID, chercher par libellé
          if (!statusId && contrat.libelle) {
            const found = this.statusEmplois.find((s: any) =>
              s.libelle?.toLowerCase() === contrat.libelle?.toLowerCase()
            );
            if (found) {
              statusId = found.id;
            }
          }

          if (statusId) {
            this.contratForm.patchValue({ status_emplois_id: statusId });
          }
        }
      },
      error: () => this.toastr.error('Erreur chargement statuts emplois'),
    });
  }

  loadContratsParents(): void {
    this.api.getall('rh', 'employees-contrats').subscribe({
      next: (res) => this.contratsParents = Array.isArray(res) ? res : res?.data ?? [],
      error: () => this.toastr.error('Erreur chargement contrats parents'),
    });
  }

  filterEmployees(searchTerm: string): void {
    const term = searchTerm.toLowerCase().trim();
    if (!term) {
      this.filteredEmployees = [...this.eligibleEmployees];
      return;
    }
    this.filteredEmployees = this.eligibleEmployees.filter(emp =>
      emp.prenom?.toLowerCase().includes(term) ||
      emp.nom?.toLowerCase().includes(term) ||
      emp.code_employee?.toLowerCase().includes(term) ||
      emp.email?.toLowerCase().includes(term)
    );
  }

  selectEmployee(employee: Employee): void {
    // Vérifier si l'employé peut être sélectionné
    if (!this.canSelectEmployee(employee)) {
      this.toastr.warning('Cet employé a déjà un contrat actif');
      return;
    }

    this.selectedEmployee = employee;
    this.contratForm.patchValue({ employee_id: employee.id });

    // Définir le type de contrat selon l'employé
    if (employee.latestContrat) {
      this.contractType = 'renew';
      this.contratForm.patchValue({
        parent_id: employee.latestContrat.id
      });
    } else {
      this.contractType = 'new';
      this.contratForm.patchValue({ parent_id: null });
    }

    // Passer directement à l'étape 2
    this.nextStep();
  }

  // Changer le type de contrat
  onContractTypeChange(type: 'new' | 'renew'): void {
    this.contractType = type;
    if (type === 'new') {
      this.contratForm.patchValue({ parent_id: null });
    } else if (this.selectedEmployee?.latestContrat) {
      this.contratForm.patchValue({ parent_id: this.selectedEmployee.latestContrat.id });
    }
  }

  // Vérifier si l'employé peut renouveler (a un contrat existant)
  canRenew(): boolean {
    return !!this.selectedEmployee?.latestContrat;
  }

  isEmployeeSelected(employee: Employee): boolean {
    return this.selectedEmployee?.id === employee.id;
  }

  getEmployeeStatus(employee: Employee): 'create' | 'renew' {
    return employee.latestContrat ? 'renew' : 'create';
  }

  getEmployeeStatusLabel(employee: Employee): string {
    return employee.latestContrat ? 'Renouveler' : 'Créer';
  }

  getInitials(employee: Employee): string {
    const first = employee.prenom?.charAt(0) || '';
    const last = employee.nom?.charAt(0) || '';
    return (first + last).toUpperCase();
  }

  // Navigation
  nextStep(): void {
    if (this.currentStep === 1 && !this.selectedEmployee) {
      this.toastr.warning('Veuillez sélectionner un employé');
      return;
    }
    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
    }
  }

  prevStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  // Soumission
  submitContrat(): void {
    if (this.contratForm.invalid) {
      this.toastr.error('Veuillez remplir tous les champs obligatoires');
      this.contratForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const raw = this.contratForm.value;
    const payload = {
      ...raw,
      date_debut: raw.date_debut ? new Date(raw.date_debut).toISOString().split('T')[0] : null,
      date_fin: raw.date_fin ? new Date(raw.date_fin).toISOString().split('T')[0] : null,
    };

    // Mode édition : UPDATE (PUT)
    if (this.editMode && this.editContratId) {
      this.api.updateByURL('rh', 'employees-contrats', this.editContratId, payload).subscribe({
        next: (res: any) => {
          if (res.status === 1) {
            this.toastr.success(res.message || 'Contrat modifié avec succès');
            this.dialogRef.close(true);
          } else {
            this.toastr.error(res.message || 'Erreur lors de la modification');
          }
          this.loading = false;
        },
        error: (err) => {
          this.toastr.error(err.error?.message || 'Erreur lors de la modification');
          this.loading = false;
        },
      });
    }
    // Mode création : CREATE
    else {
      this.api.create('rh', 'employees-contrats', payload).subscribe({
        next: (res) => {
          if (res.status === 1) {
            this.toastr.success(res.message || 'Contrat créé avec succès');
            this.dialogRef.close(true);
          } else {
            this.toastr.error(res.message || 'Erreur lors de la création');
          }
          this.loading = false;
        },
        error: (err) => {
          this.toastr.error(err.error?.message || 'Erreur lors de l\'enregistrement');
          this.loading = false;
        },
      });
    }
  }

  close(): void {
    this.dialogRef.close(false);
  }
}
