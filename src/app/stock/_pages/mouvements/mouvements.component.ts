import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ToastrService } from '../../../shared/services/toastr.service';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { MatDialog } from '@angular/material/dialog';
import { StockService } from '../../_services/stock.service';
import { MouvementStock, Depot, Product, ApiResponse, isApiSuccess } from '../../_services/stock.models';
import { ScanProductComponent } from '../../_dialogs/scan-product/scan-product.component';
import { FilterableSelectComponent, SelectItem } from '../../../shared/filterable-select/filterable-select.component';

@Component({
  selector: 'app-mouvements',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule, FilterableSelectComponent],
  templateUrl: './mouvements.component.html',
  styleUrl: './mouvements.component.scss'
})
export class MouvementsComponent implements OnInit {
  mouvements: MouvementStock[] = [];
  filteredMouvements: MouvementStock[] = [];
  depots: Depot[] = [];
  products: Product[] = [];
  loading = false;
  showForm = false;
  showDetails = false;
  isEditMode = false;
  selectedMouvement: MouvementStock | null = null;
  searchTerm = '';
  filterType = '';
  filterStatus = '';

  mouvementForm: FormGroup;

  constructor(
    private stockService: StockService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.mouvementForm = this.fb.group({
      type: ['transfert', Validators.required],
      depot_source_id: ['', Validators.required],
      depot_destination_id: [''],
      motif: [''],
      date_mouvement: [new Date().toISOString().split('T')[0], Validators.required],
      notes: [''],
      details: this.fb.array([], Validators.required)
    });
  }

  ngOnInit(): void {
    this.loadDepots();
    this.loadProducts();
    this.loadMouvements();
    this.setupFormValidation();
  }

  get details(): FormArray {
    return this.mouvementForm.get('details') as FormArray;
  }

  get depotItems(): SelectItem[] {
    return this.depots.map(d => ({ value: d.id, label: d.name, sublabel: d.localisation }));
  }

  get productItems(): SelectItem[] {
    return this.products.map(p => ({
      value: p.id,
      label: p.name,
      sublabel: p.reference,
      badge: p.category?.name
    }));
  }

  setupFormValidation(): void {
    this.mouvementForm.get('type')?.valueChanges.subscribe(type => {
      const depotDestControl = this.mouvementForm.get('depot_destination_id');
      const motifControl = this.mouvementForm.get('motif');

      if (type === 'transfert') {
        depotDestControl?.setValidators(Validators.required);
        motifControl?.clearValidators();
      } else if (type === 'consommation') {
        depotDestControl?.clearValidators();
        motifControl?.setValidators(Validators.required);
      }

      depotDestControl?.updateValueAndValidity();
      motifControl?.updateValueAndValidity();
    });
  }

  loadDepots(): void {
    this.stockService.getDepots().subscribe({
      next: (res: ApiResponse<Depot[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.depots = res.data.filter(d => d.status);
        }
      },
      error: () => this.showError('Erreur lors du chargement des dépôts')
    });
  }

  loadProducts(): void {
    this.stockService.getProducts().subscribe({
      next: (res: ApiResponse<Product[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.products = res.data.filter(p => p.status);
        }
      },
      error: () => this.showError('Erreur lors du chargement des produits')
    });
  }

  loadMouvements(): void {
    this.loading = true;
    this.stockService.getMouvements().subscribe({
      next: (res: ApiResponse<MouvementStock[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.mouvements = res.data;
          this.filterMouvements();
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des mouvements');
      }
    });
  }

  filterMouvements(): void {
    this.filteredMouvements = this.mouvements.filter(m => {
      const matchSearch = !this.searchTerm ||
        m.reference.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        m.depotSource.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        (m.depotDestination && m.depotDestination.name.toLowerCase().includes(this.searchTerm.toLowerCase()));

      const matchType = !this.filterType || m.type === this.filterType;
      const matchStatus = !this.filterStatus || m.status === this.filterStatus;

      return matchSearch && matchType && matchStatus;
    });
  }

  onSearch(): void {
    this.filterMouvements();
  }

  onFilterChange(): void {
    this.filterMouvements();
  }

  openForm(): void {
    this.showForm = true;
    this.isEditMode = false;
    this.selectedMouvement = null;
    this.mouvementForm.reset({
      type: 'transfert',
      date_mouvement: new Date().toISOString().split('T')[0]
    });
    this.details.clear();
    this.addDetailLine();
  }

  closeForm(): void {
    this.showForm = false;
    this.mouvementForm.reset();
    this.details.clear();
  }

  viewDetails(mouvement: MouvementStock): void {
    this.loading = true;
    this.stockService.getMouvement(mouvement.id).subscribe({
      next: (res: ApiResponse<MouvementStock>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.selectedMouvement = res.data;
          this.showDetails = true;
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des détails');
      }
    });
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedMouvement = null;
  }

  editMouvement(mouvement: MouvementStock): void {
    if (mouvement.status !== 'en_attente') {
      this.showError('Seuls les mouvements en attente peuvent être modifiés');
      return;
    }

    this.loading = true;
    this.stockService.getMouvement(mouvement.id).subscribe({
      next: (res: ApiResponse<MouvementStock>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.showForm = true;
          this.isEditMode = true;
          this.selectedMouvement = res.data;

          this.mouvementForm.patchValue({
            type: res.data.type,
            depot_source_id: res.data.depotSource.id,
            depot_destination_id: res.data.depotDestination?.id || '',
            motif: res.data.motif,
            date_mouvement: res.data.date_mouvement,
            notes: res.data.notes
          });

          this.details.clear();
          res.data.details.forEach(detail => {
            this.details.push(this.fb.group({
              id: [detail.id],
              product_id: [detail.product?.id, Validators.required],
              quantite: [detail.quantite, [Validators.required, Validators.min(1)]]
            }));
          });
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement du mouvement');
      }
    });
  }

  addDetailLine(): void {
    this.details.push(this.fb.group({
      product_id: ['', Validators.required],
      quantite: [1, [Validators.required, Validators.min(1)]]
    }));
  }

  openScanner(): void {
    const ref = this.dialog.open(ScanProductComponent, {
      width: '480px',
      maxWidth: '95vw',
      panelClass: 'scan-product-dialog-panel',
      autoFocus: false,
      restoreFocus: false
    });

    ref.afterClosed().subscribe((code: string | null) => {
      if (!code) return;
      this.handleScannedCode(code);
    });
  }

  private handleScannedCode(code: string): void {
    const target = code.trim().toLowerCase();
    const product = this.products.find(p =>
      p.reference?.toLowerCase() === target ||
      String(p.id) === target ||
      p.name?.toLowerCase() === target
    );

    if (!product) {
      this.showError(`Aucun produit trouvé pour le code "${code}"`);
      return;
    }

    const existingIndex = this.details.controls.findIndex(
      ctrl => Number(ctrl.get('product_id')?.value) === Number(product.id)
    );

    if (existingIndex >= 0) {
      const ctrl = this.details.at(existingIndex);
      const currentQty = Number(ctrl.get('quantite')?.value) || 0;
      ctrl.get('quantite')?.setValue(currentQty + 1);
      this.showSuccess(`+1 ${product.name} (total: ${currentQty + 1})`);
      return;
    }

    const emptyIndex = this.details.controls.findIndex(
      ctrl => !ctrl.get('product_id')?.value
    );

    if (emptyIndex >= 0) {
      this.details.at(emptyIndex).patchValue({ product_id: product.id, quantite: 1 });
    } else {
      this.details.push(this.fb.group({
        product_id: [product.id, Validators.required],
        quantite: [1, [Validators.required, Validators.min(1)]]
      }));
    }
    this.showSuccess(`${product.name} ajouté au mouvement`);
  }

  removeDetailLine(index: number): void {
    const detail = this.details.at(index).value;
    if (detail.id && this.isEditMode) {
      if (confirm('Voulez-vous vraiment supprimer cette ligne ?')) {
        this.stockService.deleteMouvementDetail(detail.id).subscribe({
          next: () => {
            this.details.removeAt(index);
            this.showSuccess('Ligne supprimée');
          },
          error: () => this.showError('Erreur lors de la suppression')
        });
      }
    } else {
      this.details.removeAt(index);
    }
  }

  saveMouvement(): void {
    if (this.mouvementForm.invalid || this.details.length === 0) {
      this.showError('Veuillez remplir tous les champs et ajouter au moins un produit');
      return;
    }

    this.loading = true;
    const data = {
      ...this.mouvementForm.value,
      details: this.details.value
    };

    const request = this.isEditMode && this.selectedMouvement
      ? this.stockService.updateMouvement(this.selectedMouvement.id, data)
      : this.stockService.createMouvement(data);

    request.subscribe({
      next: (res: ApiResponse<MouvementStock>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadMouvements();
          this.closeForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteMouvement(mouvement: MouvementStock): void {
    if (mouvement.status !== 'en_attente') {
      this.showError('Seuls les mouvements en attente peuvent être supprimés');
      return;
    }

    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de mouvement',
        message: `Voulez-vous vraiment supprimer le mouvement "${mouvement.reference}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteMouvement(mouvement.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadMouvements();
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

  validateMouvement(mouvement: MouvementStock): void {
    if (mouvement.status !== 'en_attente') {
      this.showError('Seuls les mouvements en attente peuvent être validés');
      return;
    }

    if (confirm(`Voulez-vous vraiment valider le mouvement "${mouvement.reference}" ?`)) {
      this.loading = true;
      this.stockService.validateMouvement(mouvement.id).subscribe({
        next: (res: ApiResponse<MouvementStock>) => {
          this.loading = false;
          if (isApiSuccess(res)) {
            this.showSuccess(res.message);
            this.loadMouvements();
          }
        },
        error: (err) => {
          this.loading = false;
          this.showError(err.error?.message || 'Erreur lors de la validation');
        }
      });
    }
  }

  cancelMouvement(mouvement: MouvementStock): void {
    if (mouvement.status !== 'en_attente') {
      this.showError('Seuls les mouvements en attente peuvent être annulés');
      return;
    }

    if (confirm(`Voulez-vous vraiment annuler le mouvement "${mouvement.reference}" ?`)) {
      this.loading = true;
      this.stockService.cancelMouvement(mouvement.id).subscribe({
        next: (res: ApiResponse<MouvementStock>) => {
          this.loading = false;
          if (isApiSuccess(res)) {
            this.showSuccess(res.message);
            this.loadMouvements();
          }
        },
        error: (err) => {
          this.loading = false;
          this.showError(err.error?.message || 'Erreur lors de l\'annulation');
        }
      });
    }
  }

  getTypeLabel(type: string): string {
    return type === 'transfert' ? 'Transfert' : 'Consommation';
  }

  getStatusClass(status: string): string {
    const classes: any = {
      'en_attente': 'status-pending',
      'valide': 'status-validated',
      'annule': 'status-cancelled'
    };
    return classes[status] || '';
  }

  getStatusLabel(status: string): string {
    const labels: any = {
      'en_attente': 'En attente',
      'valide': 'Validé',
      'annule': 'Annulé'
    };
    return labels[status] || status;
  }

  showSuccess(message: string): void {
    this.toastr.success(message);
  }

  showError(message: string): void {
    this.toastr.error(message);
  }
}
