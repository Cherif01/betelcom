import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialog } from '@angular/material/dialog';
import { lastValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { ToastrService } from '../../../shared/services/toastr.service';

interface CatImportRow {
  rowNumber: number;
  name: string;
  description?: string;
  errors: string[];
  isValid: boolean;
}
import { StockService } from '../../_services/stock.service';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import {
  ProductCategory,
  StockService as StockServiceModel,
  StockServiceAffectation,
  StockServiceAffectationRole,
  ApiResponse,
  isApiSuccess,
  User
} from '../../_services/stock.models';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';

@Component({
  selector: 'app-parametres',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatTabsModule
  ],
  templateUrl: './parametres.component.html',
  styleUrl: './parametres.component.scss'
})
export class ParametresComponent implements OnInit {
  // ===== Categories =====
  categories: ProductCategory[] = [];
  filteredCategories: ProductCategory[] = [];
  searchTermCategory = '';
  showCategoryForm = false;
  isCategoryEditMode = false;
  selectedCategory: ProductCategory | null = null;
  categoryForm: FormGroup;

  // ===== Services de stock =====
  stockServices: StockServiceModel[] = [];
  filteredStockServices: StockServiceModel[] = [];
  searchTermStockService = '';
  showStockServiceForm = false;
  isStockServiceEditMode = false;
  selectedStockService: StockServiceModel | null = null;
  stockServiceForm: FormGroup;

  // ===== Affectations =====
  affectations: StockServiceAffectation[] = [];
  filteredAffectations: StockServiceAffectation[] = [];
  searchTermAffectation = '';
  users: User[] = [];
  showAffectationForm = false;
  isAffectationEditMode = false;
  selectedAffectation: StockServiceAffectation | null = null;
  affectationForm: FormGroup;
  affectationRoles: { value: StockServiceAffectationRole; label: string }[] = [
    { value: 'responsable', label: 'Responsable' },
    { value: 'gerant', label: 'Gérant' }
  ];

  loading = false;

  // ===== Import catégories =====
  showCatImportModal = false;
  catImportRows: CatImportRow[] = [];
  catImportLoading = false;
  catImportProgress = 0;
  catImportDone = false;
  catImportSuccessCount = 0;
  catImportErrorCount = 0;

  get validCatImportRows(): number { return this.catImportRows.filter(r => r.isValid).length; }
  get invalidCatImportRows(): number { return this.catImportRows.filter(r => !r.isValid).length; }

  // ===== KPIs computed getters (catégories) =====
  get catTotal(): number { return this.categories.length; }
  get catActive(): number { return this.categories.filter(c => c.status).length; }
  get catInactive(): number { return this.categories.filter(c => !c.status).length; }
  get catProductsTotal(): number {
    return this.categories.reduce((sum, c) => sum + (c.products_count || 0), 0);
  }
  get catActiveRatio(): number {
    return this.catTotal ? Math.round((this.catActive / this.catTotal) * 100) : 0;
  }

  // ===== KPIs computed getters (services de stock) =====
  get srvTotal(): number { return this.stockServices.length; }
  get srvActive(): number { return this.stockServices.filter(s => s.status).length; }
  get srvInactive(): number { return this.stockServices.filter(s => !s.status).length; }
  get srvProductsTotal(): number {
    return this.stockServices.reduce(
      (sum, s) => sum + (s.products_count || s.products?.length || 0),
      0
    );
  }
  get srvAvgProducts(): number {
    return this.srvTotal ? Math.round(this.srvProductsTotal / this.srvTotal) : 0;
  }

  // ===== KPIs computed getters (affectations) =====
  get affTotal(): number { return this.affectations.length; }
  get affActive(): number { return this.affectations.filter(a => a.status).length; }
  get affResponsables(): number {
    return this.affectations.filter(a => a.role === 'responsable').length;
  }
  get affGerants(): number {
    return this.affectations.filter(a => a.role === 'gerant').length;
  }
  get affUniqueUsers(): number {
    return new Set(this.affectations.map(a => a.user.id)).size;
  }
  get affUniqueServices(): number {
    return new Set(this.affectations.map(a => a.service.id)).size;
  }

  constructor(
    private stockService: StockService,
    private publicService: PublicServiceService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.categoryForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(255)]],
      description: ['', Validators.maxLength(500)]
    });

    this.stockServiceForm = this.fb.group({
      libelle: ['', [Validators.required, Validators.maxLength(255)]],
      description: ['']
    });

    this.affectationForm = this.fb.group({
      service_id: ['', Validators.required],
      user_id: ['', Validators.required],
      role: ['responsable', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadStockServices();
    this.loadAffectations();
    this.loadUsers();
  }

  // ==================== CATEGORIES ====================
  loadCategories(): void {
    this.loading = true;
    this.stockService.getCategories().subscribe({
      next: (res: ApiResponse<ProductCategory[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.categories = res.data;
          this.filterCategories();
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des catégories');
      }
    });
  }

  filterCategories(): void {
    this.filteredCategories = this.categories.filter(c =>
      !this.searchTermCategory ||
      c.name.toLowerCase().includes(this.searchTermCategory.toLowerCase())
    );
  }

  onSearchCategory(): void {
    this.filterCategories();
  }

  openCategoryForm(): void {
    this.showCategoryForm = true;
    this.isCategoryEditMode = false;
    this.selectedCategory = null;
    this.categoryForm.reset();
  }

  closeCategoryForm(): void {
    this.showCategoryForm = false;
    this.categoryForm.reset();
  }

  editCategory(category: ProductCategory): void {
    this.showCategoryForm = true;
    this.isCategoryEditMode = true;
    this.selectedCategory = category;
    this.categoryForm.patchValue({
      name: category.name,
      description: category.description
    });
  }

  saveCategory(): void {
    if (this.categoryForm.invalid) {
      this.showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    this.loading = true;
    const data = this.categoryForm.value;
    const request = this.isCategoryEditMode && this.selectedCategory
      ? this.stockService.updateCategory(this.selectedCategory.id, data)
      : this.stockService.createCategory(data);

    request.subscribe({
      next: (res: ApiResponse<ProductCategory>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadCategories();
          this.closeCategoryForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteCategory(category: ProductCategory): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de catégorie',
        message: `Voulez-vous vraiment supprimer la catégorie "${category.name}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteCategory(category.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadCategories();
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

  toggleCategoryStatus(category: ProductCategory): void {
    this.stockService.switchCategoryStatus(category.id).subscribe({
      next: (res: ApiResponse<ProductCategory>) => {
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadCategories();
        }
      },
      error: () => this.showError('Erreur lors du changement de statut')
    });
  }

  // ==================== SERVICES DE STOCK ====================
  loadStockServices(): void {
    this.stockService.getStockServices().subscribe({
      next: (res: ApiResponse<StockServiceModel[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.stockServices = res.data;
          this.filterStockServices();
        }
      },
      error: () => this.showError('Erreur lors du chargement des services de stock')
    });
  }

  filterStockServices(): void {
    this.filteredStockServices = this.stockServices.filter(s =>
      !this.searchTermStockService ||
      s.libelle.toLowerCase().includes(this.searchTermStockService.toLowerCase())
    );
  }

  onSearchStockService(): void {
    this.filterStockServices();
  }

  openStockServiceForm(): void {
    this.showStockServiceForm = true;
    this.isStockServiceEditMode = false;
    this.selectedStockService = null;
    this.stockServiceForm.reset();
  }

  closeStockServiceForm(): void {
    this.showStockServiceForm = false;
    this.stockServiceForm.reset();
  }

  editStockService(service: StockServiceModel): void {
    this.showStockServiceForm = true;
    this.isStockServiceEditMode = true;
    this.selectedStockService = service;
    this.stockServiceForm.patchValue({
      libelle: service.libelle,
      description: service.description
    });
  }

  saveStockService(): void {
    if (this.stockServiceForm.invalid) {
      this.showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    this.loading = true;
    const data = this.stockServiceForm.value;
    const request = this.isStockServiceEditMode && this.selectedStockService
      ? this.stockService.updateStockService(this.selectedStockService.id, data)
      : this.stockService.createStockService(data);

    request.subscribe({
      next: (res: ApiResponse<StockServiceModel>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadStockServices();
          this.closeStockServiceForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteStockService(service: StockServiceModel): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de service',
        message: `Voulez-vous vraiment supprimer le service "${service.libelle}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteStockService(service.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadStockServices();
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

  toggleStockServiceStatus(service: StockServiceModel): void {
    this.stockService.switchStockServiceStatus(service.id).subscribe({
      next: (res: ApiResponse<StockServiceModel>) => {
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadStockServices();
        }
      },
      error: () => this.showError('Erreur lors du changement de statut')
    });
  }

  // ==================== AFFECTATIONS ====================
  loadAffectations(): void {
    this.stockService.getStockServiceAffectations().subscribe({
      next: (res: ApiResponse<StockServiceAffectation[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.affectations = res.data;
          this.filterAffectations();
        }
      },
      error: () => this.showError('Erreur lors du chargement des affectations')
    });
  }

  loadUsers(): void {
    this.publicService.getall('settings', 'users').subscribe({
      next: (res: ApiResponse<User[]>) => {
        if (isApiSuccess(res) && res.data) {
          this.users = res.data;
        }
      },
      error: () => this.showError('Erreur lors du chargement des utilisateurs')
    });
  }

  filterAffectations(): void {
    const term = this.searchTermAffectation.toLowerCase();
    this.filteredAffectations = this.affectations.filter(a =>
      !term ||
      a.user.name.toLowerCase().includes(term) ||
      a.service.libelle.toLowerCase().includes(term) ||
      a.role.toLowerCase().includes(term)
    );
  }

  onSearchAffectation(): void {
    this.filterAffectations();
  }

  openAffectationForm(): void {
    this.showAffectationForm = true;
    this.isAffectationEditMode = false;
    this.selectedAffectation = null;
    this.affectationForm.reset({ role: 'responsable' });
    this.affectationForm.get('user_id')?.enable();
  }

  closeAffectationForm(): void {
    this.showAffectationForm = false;
    this.affectationForm.reset({ role: 'responsable' });
    this.affectationForm.get('user_id')?.enable();
  }

  editAffectation(affectation: StockServiceAffectation): void {
    this.showAffectationForm = true;
    this.isAffectationEditMode = true;
    this.selectedAffectation = affectation;
    this.affectationForm.patchValue({
      service_id: affectation.service.id,
      user_id: affectation.user.id,
      role: affectation.role
    });
    this.affectationForm.get('user_id')?.disable();
  }

  saveAffectation(): void {
    if (this.affectationForm.invalid) {
      this.showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    this.loading = true;
    const data = this.affectationForm.getRawValue();
    const request = this.isAffectationEditMode && this.selectedAffectation
      ? this.stockService.updateStockServiceAffectation(this.selectedAffectation.id, data)
      : this.stockService.createStockServiceAffectation(data);

    request.subscribe({
      next: (res: ApiResponse<StockServiceAffectation>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadAffectations();
          this.closeAffectationForm();
        } else {
          this.showError(res.message || 'Erreur lors de l\'enregistrement');
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteAffectation(affectation: StockServiceAffectation): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression d\'affectation',
        message: `Voulez-vous vraiment supprimer l'affectation de "${affectation.user.name}" au service "${affectation.service.libelle}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteStockServiceAffectation(affectation.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadAffectations();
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

  toggleAffectationStatus(affectation: StockServiceAffectation): void {
    this.stockService.switchStockServiceAffectationStatus(affectation.id).subscribe({
      next: (res: ApiResponse<StockServiceAffectation>) => {
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadAffectations();
        }
      },
      error: () => this.showError('Erreur lors du changement de statut')
    });
  }

  getRoleLabel(role: StockServiceAffectationRole): string {
    return this.affectationRoles.find(r => r.value === role)?.label || role;
  }

  // ==================== IMPORT EXCEL — CATÉGORIES ====================

  openCatImportModal(): void {
    this.showCatImportModal = true;
    this.catImportRows = [];
    this.catImportLoading = false;
    this.catImportProgress = 0;
    this.catImportDone = false;
    this.catImportSuccessCount = 0;
    this.catImportErrorCount = 0;
  }

  closeCatImportModal(): void {
    if (this.catImportLoading) return;
    this.showCatImportModal = false;
    this.catImportRows = [];
    this.catImportDone = false;
    this.catImportProgress = 0;
  }

  downloadCatTemplate(): void {
    const wb = XLSX.utils.book_new();

    const ws = XLSX.utils.aoa_to_sheet([
      ['name', 'description'],
      ['Informatique', 'Matériel et consommables informatiques'],
      ['Bureau', 'Fournitures de bureau'],
    ]);
    ws['!cols'] = [{ wch: 30 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Catégories');

    XLSX.writeFile(wb, 'modele_import_categories.xlsx');
  }

  onCatImportFileSelect(event: Event): void {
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

      this.catImportRows = dataRows.map((row, i) => this.parseCatImportRow(row, i + 2));
      this.catImportDone = false;
      this.catImportProgress = 0;
      this.catImportSuccessCount = 0;
      this.catImportErrorCount = 0;
    };

    reader.readAsBinaryString(file);
    input.value = '';
  }

  private parseCatImportRow(row: any[], rowNumber: number): CatImportRow {
    const [rawName, rawDesc] = row;
    const errors: string[] = [];

    const name = String(rawName ?? '').trim();
    const description = rawDesc != null && String(rawDesc).trim() !== '' ? String(rawDesc).trim() : undefined;

    if (!name) errors.push('Nom obligatoire (colonne A)');
    else if (name.length < 2) errors.push('Nom trop court — minimum 2 caractères');

    return { rowNumber, name, description, errors, isValid: errors.length === 0 };
  }

  async processCatImport(): Promise<void> {
    const valid = this.catImportRows.filter(r => r.isValid);
    if (valid.length === 0) return;

    this.catImportLoading  = true;
    this.catImportProgress = 0;
    this.catImportSuccessCount = 0;
    this.catImportErrorCount   = 0;

    for (let i = 0; i < valid.length; i++) {
      const row = valid[i];

      try {
        const res = await lastValueFrom(
          this.stockService.createCategory({ name: row.name, description: row.description })
        );
        if (isApiSuccess(res)) {
          this.catImportSuccessCount++;
        } else {
          this.catImportErrorCount++;
          row.errors.push(res.message || 'Erreur API');
          row.isValid = false;
        }
      } catch (err: any) {
        this.catImportErrorCount++;
        row.errors.push(err?.error?.message || 'Erreur réseau');
        row.isValid = false;
      }

      this.catImportProgress = Math.round(((i + 1) / valid.length) * 100);
    }

    this.catImportLoading = false;
    this.catImportDone    = true;

    if (this.catImportSuccessCount > 0) {
      this.toastr.success(`${this.catImportSuccessCount} catégorie(s) importée(s) avec succès`);
      this.loadCategories();
    }
    if (this.catImportErrorCount > 0) {
      this.toastr.error(`${this.catImportErrorCount} ligne(s) ignorée(s) — voir le rapport`);
    }
  }

  // ==================== NOTIFICATIONS ====================
  showSuccess(message: string): void {
    this.toastr.success(message);
  }

  showError(message: string): void {
    this.toastr.error(message);
  }
}
