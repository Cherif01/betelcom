import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { lastValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { ToastrService } from '../../../shared/services/toastr.service';
import { StockService } from '../../_services/stock.service';
import { Product, ProductCategory, StockService as StockServiceModel, ApiResponse, isApiSuccess } from '../../_services/stock.models';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';

interface ImportRow {
  rowNumber: number;
  reference?: string;
  name: string;
  description?: string;
  category_id: number;
  service_id: number;
  unite_mesure: string;
  stock_minimum: number;
  errors: string[];
  isValid: boolean;
  categoryName?: string;
  serviceName?: string;
}

@Component({
  selector: 'app-produits',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatDialogModule,
    MatMenuModule,
    MatDividerModule,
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

  // ===== Pagination =====
  currentPage = 1;
  readonly pageSize = 10;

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

  // ===== Import Excel state =====
  showImportModal = false;
  importRows: ImportRow[] = [];
  importLoading = false;
  importProgress = 0;
  importDone = false;
  importSuccessCount = 0;
  importErrorCount = 0;

  get validImportRows(): number { return this.importRows.filter(r => r.isValid).length; }
  get invalidImportRows(): number { return this.importRows.filter(r => !r.isValid).length; }

  // ===== Pagination getters =====
  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredProducts.length / this.pageSize));
  }

  get paginatedProducts(): Product[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredProducts.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    const total = this.totalPages;
    const cur   = this.currentPage;
    const from  = Math.max(1, Math.min(cur - 2, total - 4));
    const to    = Math.min(total, from + 4);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  }

  get paginationStart(): number {
    return this.filteredProducts.length === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get paginationEnd(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredProducts.length);
  }

  goToPage(n: number): void {
    if (n >= 1 && n <= this.totalPages) this.currentPage = n;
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
    this.currentPage = 1;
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

  // ========== IMPORT EXCEL ==========

  openImportModal(): void {
    this.showImportModal = true;
    this.importRows = [];
    this.importLoading = false;
    this.importProgress = 0;
    this.importDone = false;
    this.importSuccessCount = 0;
    this.importErrorCount = 0;
  }

  closeImportModal(): void {
    if (this.importLoading) return;
    this.showImportModal = false;
    this.importRows = [];
    this.importDone = false;
    this.importProgress = 0;
  }

  downloadTemplate(): void {
    const wb = XLSX.utils.book_new();

    const headers = ['reference', 'name', 'description', 'category_id', 'service_id', 'unite_mesure', 'stock_minimum'];
    const example = [
      'REF-001',
      'Exemple Produit',
      'Description optionnelle',
      this.categories[0]?.id ?? 1,
      this.stockServices[0]?.id ?? 1,
      'pièce',
      5,
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, example]);
    ws['!cols'] = [
      { wch: 15 }, { wch: 30 }, { wch: 40 },
      { wch: 15 }, { wch: 15 }, { wch: 18 }, { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Produits');

    const wsCat = XLSX.utils.aoa_to_sheet([
      ['ID', 'Nom de la catégorie'],
      ...this.categories.map(c => [c.id, c.name]),
    ]);
    wsCat['!cols'] = [{ wch: 8 }, { wch: 35 }];
    XLSX.utils.book_append_sheet(wb, wsCat, 'Catégories (référence)');

    const wsSvc = XLSX.utils.aoa_to_sheet([
      ['ID', 'Service de stock'],
      ...this.stockServices.map(s => [s.id, s.libelle]),
    ]);
    wsSvc['!cols'] = [{ wch: 8 }, { wch: 35 }];
    XLSX.utils.book_append_sheet(wb, wsSvc, 'Services (référence)');

    XLSX.writeFile(wb, 'modele_import_produits.xlsx');
  }

  onImportFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      const data = e.target?.result;
      if (!data) return;

      const wb = XLSX.read(data, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];

      const dataRows = rows.slice(1).filter(r => r.some((c: any) => c !== undefined && c !== null && c !== ''));

      if (dataRows.length === 0) {
        this.toastr.error('Aucune donnée trouvée dans le fichier');
        input.value = '';
        return;
      }

      this.importRows = dataRows.map((row, i) => this.parseImportRow(row, i + 2));
      this.importDone = false;
      this.importProgress = 0;
      this.importSuccessCount = 0;
      this.importErrorCount = 0;
    };

    reader.readAsBinaryString(file);
    input.value = '';
  }

  private parseImportRow(row: any[], rowNumber: number): ImportRow {
    const [rawRef, rawName, rawDesc, rawCatId, rawSvcId, rawUnite, rawStockMin] = row;

    const errors: string[] = [];

    const reference = rawRef != null && String(rawRef).trim() !== '' ? String(rawRef).trim() : undefined;
    const name      = String(rawName ?? '').trim();
    const description = rawDesc != null && String(rawDesc).trim() !== '' ? String(rawDesc).trim() : undefined;
    const category_id = parseInt(String(rawCatId ?? ''), 10);
    const service_id  = parseInt(String(rawSvcId ?? ''), 10);
    const unite_mesure = String(rawUnite ?? '').trim();
    const stock_minimum = parseFloat(String(rawStockMin ?? '0'));

    if (!name)                          errors.push('Nom obligatoire (colonne B)');
    if (!rawCatId || isNaN(category_id)) errors.push('ID catégorie invalide (colonne D)');
    if (!rawSvcId || isNaN(service_id))  errors.push('ID service invalide (colonne E)');
    if (!unite_mesure)                   errors.push('Unité de mesure obligatoire (colonne F)');
    if (isNaN(stock_minimum) || stock_minimum < 0) errors.push('Stock minimum invalide — nombre ≥ 0 (colonne G)');

    const category = !isNaN(category_id) ? this.categories.find(c => c.id === category_id) : undefined;
    const service  = !isNaN(service_id)  ? this.stockServices.find(s => s.id === service_id) : undefined;

    if (!isNaN(category_id) && category_id > 0 && !category)
      errors.push(`Catégorie ID ${category_id} introuvable`);
    if (!isNaN(service_id) && service_id > 0 && !service)
      errors.push(`Service ID ${service_id} introuvable`);

    return {
      rowNumber,
      reference,
      name,
      description,
      category_id,
      service_id,
      unite_mesure,
      stock_minimum,
      errors,
      isValid: errors.length === 0,
      categoryName: category?.name,
      serviceName:  service?.libelle,
    };
  }

  async processImport(): Promise<void> {
    const valid = this.importRows.filter(r => r.isValid);
    if (valid.length === 0) return;

    this.importLoading  = true;
    this.importProgress = 0;
    this.importSuccessCount = 0;
    this.importErrorCount   = 0;

    for (let i = 0; i < valid.length; i++) {
      const row = valid[i];
      const fd  = new FormData();

      if (row.reference)   fd.append('reference',    row.reference);
      fd.append('name',          row.name);
      if (row.description) fd.append('description',  row.description);
      fd.append('category_id',   String(row.category_id));
      fd.append('service_id',    String(row.service_id));
      fd.append('unite_mesure',  row.unite_mesure);
      fd.append('stock_minimum', String(row.stock_minimum));

      try {
        const res = await lastValueFrom(this.stockService.createProduct(fd));
        if (isApiSuccess(res)) {
          this.importSuccessCount++;
        } else {
          this.importErrorCount++;
          row.errors.push(res.message || 'Erreur API');
          row.isValid = false;
        }
      } catch (err: any) {
        this.importErrorCount++;
        row.errors.push(err?.error?.message || 'Erreur réseau');
        row.isValid = false;
      }

      this.importProgress = Math.round(((i + 1) / valid.length) * 100);
    }

    this.importLoading = false;
    this.importDone    = true;

    if (this.importSuccessCount > 0) {
      this.toastr.success(`${this.importSuccessCount} produit(s) importé(s) avec succès`);
      this.loadProducts();
    }
    if (this.importErrorCount > 0) {
      this.toastr.error(`${this.importErrorCount} ligne(s) ignorée(s) — voir le rapport`);
    }
  }
}
