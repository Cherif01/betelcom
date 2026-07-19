import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { ToastrService } from '../../../shared/services/toastr.service';
import { StockService } from '../../_services/stock.service';
import { Product, ProductCategory, StockService as StockServiceModel, ApiResponse, isApiSuccess } from '../../_services/stock.models';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';

@Component({
  selector: 'app-produits',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatDialogModule
  ],
  templateUrl: './produits.component.html',
  styleUrl: './produits.component.scss'
})
export class ProduitsComponent implements OnInit {
  products: Product[] = [];
  categories: ProductCategory[] = [];
  stockServices: StockServiceModel[] = [];
  filteredProducts: Product[] = [];
  loading = false;
  showForm = false;
  showDetails = false;
  isEditMode = false;
  selectedProduct: Product | null = null;
  searchTerm = '';
  selectedCategoryFilter = '';

  productForm: FormGroup;
  selectedImage: File | null = null;
  imagePreview: string | null = null;

  // ===== KPIs computed getters (statistiques produits / stock) =====
  get totalProducts(): number { return this.products.length; }
  get activeProducts(): number { return this.products.filter(p => p.status).length; }
  get inactiveProducts(): number { return this.products.filter(p => !p.status).length; }

  /** Produits en rupture : stock_actuel = 0 (uniquement si le champ existe) */
  get outOfStockProducts(): number {
    return this.products.filter(p => (p.stock_actuel ?? null) !== null && (p.stock_actuel as number) <= 0).length;
  }

  /** Produits dont le stock est sous le seuil minimum (mais pas forcément 0) */
  get lowStockProducts(): number {
    return this.products.filter(p => {
      const actuel = p.stock_actuel ?? null;
      if (actuel === null) return false;
      return actuel > 0 && actuel <= (p.stock_minimum || 0);
    }).length;
  }

  /** Produits dont le niveau est sain */
  get healthyStockProducts(): number {
    return this.products.filter(p => {
      const actuel = p.stock_actuel ?? null;
      if (actuel === null) return false;
      return actuel > (p.stock_minimum || 0);
    }).length;
  }

  get distinctCategoriesCount(): number {
    return new Set(this.products.map(p => p.category?.id).filter(id => !!id)).size;
  }

  get distinctServicesCount(): number {
    return new Set(this.products.map(p => p.service?.id).filter(id => !!id)).size;
  }

  get totalStockUnits(): number {
    return this.products.reduce((sum, p) => sum + (p.stock_actuel ?? 0), 0);
  }

  get activeRatio(): number {
    return this.totalProducts ? Math.round((this.activeProducts / this.totalProducts) * 100) : 0;
  }

  get healthRatio(): number {
    const tracked = this.outOfStockProducts + this.lowStockProducts + this.healthyStockProducts;
    return tracked ? Math.round((this.healthyStockProducts / tracked) * 100) : 0;
  }

  constructor(
    private stockService: StockService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.productForm = this.fb.group({
      reference: [''],
      name: ['', [Validators.required, Validators.maxLength(255)]],
      description: [''],
      category_id: ['', Validators.required],
      service_id: ['', Validators.required],
      unite_mesure: ['', [Validators.required, Validators.maxLength(50)]],
      stock_minimum: [0, [Validators.required, Validators.min(0)]],
    });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadStockServices();
    this.loadProducts();
  }

  loadStockServices(): void {
    this.stockService.getStockServices().subscribe({
      next: (res: ApiResponse<StockServiceModel[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.stockServices = res.data.filter(s => s.status);
        }
      },
      error: () => this.showError('Erreur lors du chargement des services de stock')
    });
  }

  loadCategories(): void {
    this.stockService.getCategories().subscribe({
      next: (res: ApiResponse<ProductCategory[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.categories = res.data.filter(cat => cat.status);
        }
      },
      error: (err) => this.showError('Erreur lors du chargement des catégories')
    });
  }

  loadProducts(): void {
    this.loading = true;
    this.stockService.getProducts().subscribe({
      next: (res: ApiResponse<Product[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.products = res.data;
          this.filterProducts();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError('Erreur lors du chargement des produits');
      }
    });
  }

  filterProducts(): void {
    this.filteredProducts = this.products.filter(product => {
      const matchSearch = !this.searchTerm ||
        product.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        product.reference.toLowerCase().includes(this.searchTerm.toLowerCase());

      const matchCategory = !this.selectedCategoryFilter ||
        product.category.id.toString() === this.selectedCategoryFilter;

      return matchSearch && matchCategory;
    });
  }

  onSearch(): void {
    this.filterProducts();
  }

  onCategoryFilter(): void {
    this.filterProducts();
  }

  openForm(): void {
    this.showForm = true;
    this.isEditMode = false;
    this.selectedProduct = null;
    this.productForm.reset({ stock_minimum: 0 });
    this.selectedImage = null;
    this.imagePreview = null;
  }

  closeForm(): void {
    this.showForm = false;
    this.productForm.reset();
    this.selectedImage = null;
    this.imagePreview = null;
  }

  editProduct(product: Product): void {
    this.showDetails = false; // Close details modal if open
    this.showForm = true;
    this.isEditMode = true;
    this.selectedProduct = product;
    this.imagePreview = product.image;

    this.productForm.patchValue({
      reference: product.reference,
      name: product.name,
      description: product.description,
      category_id: product.category.id,
      service_id: product.service?.id ?? '',
      unite_mesure: product.unite_mesure,
      stock_minimum: product.stock_minimum,
    });
  }

  viewProductDetails(product: Product): void {
    this.selectedProduct = product;
    this.showDetails = true;
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedProduct = null;
  }

  onImageSelect(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedImage = file;

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.imagePreview = e.target.result;
      };
      reader.readAsDataURL(file);
    }
  }

  removeImage(): void {
    this.selectedImage = null;
    this.imagePreview = this.isEditMode && this.selectedProduct ? this.selectedProduct.image : null;
  }

  saveProduct(): void {
    if (this.productForm.invalid) {
      this.showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    const formData = new FormData();
    const formValue = this.productForm.value;

    Object.keys(formValue).forEach(key => {
      if (formValue[key] !== null && formValue[key] !== '') {
        formData.append(key, formValue[key]);
      }
    });

    if (this.selectedImage) {
      formData.append('image', this.selectedImage);
    }

    this.loading = true;
    const request = this.isEditMode && this.selectedProduct
      ? this.stockService.updateProduct(this.selectedProduct.id, formData)
      : this.stockService.createProduct(formData);

    request.subscribe({
      next: (res: ApiResponse<Product>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadProducts();
          this.closeForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteProduct(product: Product): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de produit',
        message: `Voulez-vous vraiment supprimer le produit "${product.name}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteProduct(product.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadProducts();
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

  toggleStatus(product: Product): void {
    this.stockService.switchProductStatus(product.id).subscribe({
      next: (res: ApiResponse<Product>) => {
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadProducts();
        }
      },
      error: (err) => this.showError('Erreur lors du changement de statut')
    });
  }

  getCategoryName(categoryId: number): string {
    const category = this.categories.find(c => c.id === categoryId);
    return category ? category.name : '';
  }

  showSuccess(message: string): void {
    this.toastr.success(message);
  }

  showError(message: string): void {
    this.toastr.error(message);
  }
}
