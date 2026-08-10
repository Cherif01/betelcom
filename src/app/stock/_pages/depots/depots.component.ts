import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { ToastrService } from '../../../shared/services/toastr.service';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { MatDialog } from '@angular/material/dialog';
import { StockService } from '../../_services/stock.service';
import { Depot, User, ApiResponse, isApiSuccess } from '../../_services/stock.models';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { DepotStockDialogComponent } from '../../_dialogs/depot-stock/depot-stock.component';

@Component({
  selector: 'app-depots',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule, MatMenuModule, MatDividerModule],
  templateUrl: './depots.component.html',
  styleUrl: './depots.component.scss'
})
export class DepotsComponent implements OnInit {
  depots: Depot[] = [];
  filteredDepots: Depot[] = [];
  users: any[] = [];
  filteredUsers: any[] = [];
  loading = false;
  showForm = false;
  isEditMode = false;
  selectedDepot: Depot | null = null;
  searchTerm = '';
  userSearchTerm = '';
  showUserDropdown = false;
  viewMode: 'grid' | 'list' = 'grid';

  depotForm: FormGroup;

  constructor(
    private stockService: StockService,
    private publicService: PublicServiceService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.depotForm = this.fb.group({
      reference: [''],
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(255)]],
      description: [''],
      localisation: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(500)]],
      responsable_id: [''],
      capacite_max: ['', Validators.min(1)]
    });
  }

  ngOnInit(): void {
    try {
      const saved = localStorage.getItem('stock.depots.viewMode');
      if (saved === 'list' || saved === 'grid') this.viewMode = saved;
    } catch {}
    this.loadUsers();
    this.loadDepots();
  }

  loadUsers(): void {
    this.publicService.getall('auth', 'users/auth').subscribe({
      next: (res: any) => {
        if (isApiSuccess(res) && res.data) {
          this.users = res.data;
          this.filteredUsers = res.data;
        }
      },
      error: (err) => {
        console.error('Erreur chargement utilisateurs:', err);
        this.showError('Erreur lors du chargement des utilisateurs');
      }
    });
  }

  filterUsers(): void {
    if (!this.userSearchTerm) {
      this.filteredUsers = this.users;
    } else {
      const search = this.userSearchTerm.toLowerCase();
      this.filteredUsers = this.users.filter(user =>
        `${user.firstname} ${user.lastname}`.toLowerCase().includes(search) ||
        (user.email && user.email.toLowerCase().includes(search))
      );
    }
  }

  onUserSearch(): void {
    this.filterUsers();
    this.showUserDropdown = true;
  }

  selectUser(user: any): void {
    this.depotForm.patchValue({ responsable_id: user.id });
    this.userSearchTerm = `${user.firstname} ${user.lastname}`;
    this.showUserDropdown = false;
  }

  clearUserSelection(): void {
    this.depotForm.patchValue({ responsable_id: '' });
    this.userSearchTerm = '';
    this.filteredUsers = this.users;
    this.showUserDropdown = false;
  }

  toggleUserDropdown(): void {
    this.showUserDropdown = !this.showUserDropdown;
    if (this.showUserDropdown) {
      this.filterUsers();
    }
  }

  loadDepots(): void {
    this.loading = true;
    this.stockService.getDepots().subscribe({
      next: (res: ApiResponse<Depot[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.depots = res.data;
          this.filterDepots();
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des dépôts');
      }
    });
  }

  filterDepots(): void {
    this.filteredDepots = this.depots.filter(d =>
      !this.searchTerm ||
      d.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      d.reference.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      (d.localisation && d.localisation.toLowerCase().includes(this.searchTerm.toLowerCase()))
    );
  }

  onSearch(): void {
    this.filterDepots();
  }

  setViewMode(mode: 'grid' | 'list'): void {
    this.viewMode = mode;
    try {
      localStorage.setItem('stock.depots.viewMode', mode);
    } catch {}
  }

  openForm(): void {
    this.showForm = true;
    this.isEditMode = false;
    this.selectedDepot = null;
    this.depotForm.reset();
    this.userSearchTerm = '';
    this.filteredUsers = this.users;
    this.showUserDropdown = false;
  }

  closeForm(): void {
    this.showForm = false;
    this.depotForm.reset();
    this.userSearchTerm = '';
    this.filteredUsers = this.users;
    this.showUserDropdown = false;
  }

  editDepot(depot: Depot): void {
    this.showForm = true;
    this.isEditMode = true;
    this.selectedDepot = depot;
    this.depotForm.patchValue({
      reference: depot.reference,
      name: depot.name,
      description: depot.description,
      localisation: depot.localisation,
      responsable_id: depot.responsable?.id || '',
      capacite_max: depot.capacite_max
    });

    // Set user search term if responsable exists
    if (depot.responsable) {
      this.userSearchTerm = `${depot.responsable.firstname} ${depot.responsable.lastname}`;
    } else {
      this.userSearchTerm = '';
    }
    this.filteredUsers = this.users;
    this.showUserDropdown = false;
  }

  saveDepot(): void {
    if (this.depotForm.invalid) {
      this.showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    this.loading = true;
    const data = this.depotForm.value;
    const request = this.isEditMode && this.selectedDepot
      ? this.stockService.updateDepot(this.selectedDepot.id, data)
      : this.stockService.createDepot(data);

    request.subscribe({
      next: (res: ApiResponse<Depot>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadDepots();
          this.closeForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteDepot(depot: Depot): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de dépôt',
        message: `Voulez-vous vraiment supprimer le dépôt "${depot.name}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteDepot(depot.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadDepots();
            }
          },
          error: (err) => {
            this.loading = false;
            this.showError(err.error?.message || 'Erreur lors de la suppression');
          }
        });
      }
    });
  }

  toggleStatus(depot: Depot): void {
    this.stockService.switchDepotStatus(depot.id).subscribe({
      next: (res: ApiResponse<Depot>) => {
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadDepots();
        }
      },
      error: () => this.showError('Erreur lors du changement de statut')
    });
  }

  viewStock(depot: Depot): void {
    this.dialog.open(DepotStockDialogComponent, {
      width: '900px',
      maxWidth: '95vw',
      panelClass: 'depot-stock-dialog-panel',
      data: { depot },
    });
  }

  showSuccess(message: string): void {
    this.toastr.success(message);
  }

  showError(message: string): void {
    this.toastr.error(message);
  }
}
