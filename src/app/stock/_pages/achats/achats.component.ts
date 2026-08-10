import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ToastrService } from '../../../shared/services/toastr.service';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { MatDialog } from '@angular/material/dialog';
import { StockService } from '../../_services/stock.service';
import { Achat, Fournisseur, Product, AchatDetail, ApiResponse, isApiSuccess } from '../../_services/stock.models';
import { FormatNumberDirective } from '../../../admin/directives/format-number.directive';
import { FilterableSelectComponent, SelectItem } from '../../../shared/filterable-select/filterable-select.component';

@Component({
  selector: 'app-achats',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule, FormatNumberDirective, FilterableSelectComponent],
  templateUrl: './achats.component.html',
  styleUrl: './achats.component.scss'
})
export class AchatsComponent implements OnInit {
  achats: Achat[] = [];
  filteredAchats: Achat[] = [];
  fournisseurs: Fournisseur[] = [];
  products: Product[] = [];
  loading = false;
  showForm = false;
  showDetails = false;
  isEditMode = false;
  selectedAchat: Achat | null = null;
  searchTerm = '';
  filterStatus = '';

  achatForm: FormGroup;

  constructor(
    private stockService: StockService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.achatForm = this.fb.group({
      fournisseur_id: ['', Validators.required],
      date_achat: [new Date().toISOString().split('T')[0], Validators.required],
      notes: [''],
      details: this.fb.array([], Validators.required)
    });
  }

  ngOnInit(): void {
    this.loadFournisseurs();
    this.loadProducts();
    this.loadAchats();
  }

  get details(): FormArray {
    return this.achatForm.get('details') as FormArray;
  }

  get fournisseurItems(): SelectItem[] {
    return this.fournisseurs.map(f => ({ value: f.id, label: f.name }));
  }

  get productItems(): SelectItem[] {
    return this.products.map(p => ({
      value: p.id,
      label: p.name,
      sublabel: p.reference,
      badge: p.category?.name
    }));
  }

  loadFournisseurs(): void {
    this.stockService.getFournisseurs().subscribe({
      next: (res: ApiResponse<Fournisseur[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.fournisseurs = res.data.filter(f => f.status);
        }
      },
      error: () => this.showError('Erreur lors du chargement des fournisseurs')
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

  loadAchats(): void {
    this.loading = true;
    this.stockService.getAchats().subscribe({
      next: (res: ApiResponse<Achat[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.achats = res.data;
          this.filterAchats();
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des achats');
      }
    });
  }

  filterAchats(): void {
    this.filteredAchats = this.achats.filter(a => {
      const matchSearch = !this.searchTerm ||
        a.reference.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        a.fournisseur.name.toLowerCase().includes(this.searchTerm.toLowerCase());

      const matchStatus = !this.filterStatus || a.status === this.filterStatus;

      return matchSearch && matchStatus;
    });
  }

  onSearch(): void {
    this.filterAchats();
  }

  onFilterStatus(): void {
    this.filterAchats();
  }

  openForm(): void {
    this.showForm = true;
    this.isEditMode = false;
    this.selectedAchat = null;
    this.achatForm.reset({
      date_achat: new Date().toISOString().split('T')[0]
    });
    this.details.clear();
    this.addDetailLine();
  }

  closeForm(): void {
    this.showForm = false;
    this.achatForm.reset();
    this.details.clear();
  }

  viewDetails(achat: Achat): void {
    this.loading = true;
    this.stockService.getAchat(achat.id).subscribe({
      next: (res: ApiResponse<Achat>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.selectedAchat = res.data;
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
    this.selectedAchat = null;
  }

  editAchat(achat: Achat): void {
    if (achat.status !== 'en_attente') {
      this.showError('Seuls les achats en attente peuvent être modifiés');
      return;
    }

    this.loading = true;
    this.stockService.getAchat(achat.id).subscribe({
      next: (res: ApiResponse<Achat>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.showForm = true;
          this.isEditMode = true;
          this.selectedAchat = res.data;

          this.achatForm.patchValue({
            fournisseur_id: res.data.fournisseur.id,
            date_achat: res.data.date_achat,
            notes: res.data.notes
          });

          this.details.clear();
          res.data.details.forEach(detail => {
            this.details.push(this.fb.group({
              id: [detail.id],
              product_id: [detail.product?.id, Validators.required],
              quantite: [detail.quantite, [Validators.required, Validators.min(1)]],
              prix_unitaire: [detail.prix_unitaire, [Validators.required, Validators.min(0)]],
              unite: [detail.unite]
            }));
          });
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement de l\'achat');
      }
    });
  }

  addDetailLine(): void {
    this.details.push(this.fb.group({
      product_id: ['', Validators.required],
      quantite: [1, [Validators.required, Validators.min(1)]],
      prix_unitaire: [0, [Validators.required, Validators.min(0)]],
      unite: ['']
    }));
  }

  removeDetailLine(index: number): void {
    const detail = this.details.at(index).value;

    if (detail.id && this.isEditMode) {
      // Si c'est une ligne existante, appeler l'API pour la supprimer
      if (confirm('Voulez-vous vraiment supprimer cette ligne ?')) {
        this.stockService.deleteAchatDetail(detail.id).subscribe({
          next: () => {
            this.details.removeAt(index);
            this.showSuccess('Ligne supprimée');
          },
          error: () => this.showError('Erreur lors de la suppression')
        });
      }
    } else {
      // Sinon juste retirer du formulaire
      this.details.removeAt(index);
    }
  }

  onProductChange(index: number): void {
    const productId = this.details.at(index).get('product_id')?.value;
    const product = this.products.find(p => p.id === Number(productId));
    if (product) {
      this.details.at(index).patchValue({
        unite: product.unite_mesure
      });
    }
  }

  calculateDetailTotal(detail: any): number {
    return (detail.value.quantite || 0) * (detail.value.prix_unitaire || 0);
  }

  calculateTotal(): number {
    return this.details.controls.reduce((sum, detail) => sum + this.calculateDetailTotal(detail), 0);
  }

  saveAchat(): void {
    if (this.achatForm.invalid || this.details.length === 0) {
      this.showError('Veuillez remplir tous les champs et ajouter au moins un produit');
      return;
    }

    console.log('Valeurs brutes du formulaire:', this.achatForm.value);
    console.log('Détails bruts:', this.details.value);

    // Vérifier que tous les détails ont un product_id valide
    const invalidDetails = this.details.controls.some(detail => {
      const productId = detail.get('product_id')?.value;
      console.log('Product ID pour cette ligne:', productId);
      return !productId || productId === '' || productId === null;
    });

    if (invalidDetails) {
      this.showError('Veuillez sélectionner un produit pour chaque ligne');
      return;
    }

    this.loading = true;

    // Construire le payload avec conversion explicite des IDs en nombres
    const details = this.details.value.map((detail: any) => {
      const mappedDetail: any = {
        product_id: Number(detail.product_id),
        quantite: Number(detail.quantite),
        prix_unitaire: Number(detail.prix_unitaire),
        unite: detail.unite || ''
      };

      // Ajouter l'ID seulement en mode édition
      if (detail.id) {
        mappedDetail.id = detail.id;
      }

      return mappedDetail;
    });

    const data = {
      fournisseur_id: Number(this.achatForm.value.fournisseur_id),
      date_achat: this.achatForm.value.date_achat,
      notes: this.achatForm.value.notes || null,
      details: details
    };

    console.log('Payload final envoyé:', JSON.stringify(data, null, 2));

    const request = this.isEditMode && this.selectedAchat
      ? this.stockService.updateAchat(this.selectedAchat.id, data)
      : this.stockService.createAchat(data);

    request.subscribe({
      next: (res: ApiResponse<Achat>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadAchats();
          this.closeForm();
        }
      },
      error: (err) => {
        this.loading = false;
        console.error('Erreur détaillée:', err);
        console.error('Erreur response:', err.error);
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteAchat(achat: Achat): void {
    if (achat.status !== 'en_attente') {
      this.showError('Seuls les achats en attente peuvent être supprimés');
      return;
    }

    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression d\'achat',
        message: `Voulez-vous vraiment supprimer l'achat "${achat.reference}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteAchat(achat.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadAchats();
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

  getStatusClass(status: string): string {
    const classes: any = {
      'en_attente': 'status-pending',
      'partiellement_recu': 'status-partial',
      'recu': 'status-received',
      'annule': 'status-cancelled'
    };
    return classes[status] || '';
  }

  getStatusLabel(status: string): string {
    const labels: any = {
      'en_attente': 'En attente',
      'partiellement_recu': 'Partiellement reçu',
      'recu': 'Reçu',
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
