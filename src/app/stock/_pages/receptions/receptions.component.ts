import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ToastrService } from '../../../shared/services/toastr.service';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { MatDialog } from '@angular/material/dialog';
import { StockService } from '../../_services/stock.service';
import { Reception, Achat, Depot, Product, ApiResponse, isApiSuccess } from '../../_services/stock.models';
import { FilterableSelectComponent, SelectItem } from '../../../shared/filterable-select/filterable-select.component';

@Component({
  selector: 'app-receptions',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule, FilterableSelectComponent],
  templateUrl: './receptions.component.html',
  styleUrl: './receptions.component.scss'
})
export class ReceptionsComponent implements OnInit {
  receptions: Reception[] = [];
  filteredReceptions: Reception[] = [];
  achats: Achat[] = [];
  depots: Depot[] = [];
  products: Product[] = [];
  selectedAchatDetails: any[] = [];
  loading = false;
  showForm = false;
  showDetails = false;
  isEditMode = false;
  selectedReception: Reception | null = null;
  searchTerm = '';

  receptionForm: FormGroup;

  constructor(
    private stockService: StockService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.receptionForm = this.fb.group({
      achat_id: ['', Validators.required],
      depot_id: ['', Validators.required],
      date_reception: [new Date().toISOString().split('T')[0], Validators.required],
      notes: [''],
      details: this.fb.array([], Validators.required)
    });
  }

  ngOnInit(): void {
    this.loadAchats();
    this.loadDepots();
    this.loadProducts();
    this.loadReceptions();
  }

  get details(): FormArray {
    return this.receptionForm.get('details') as FormArray;
  }

  get achatItems(): SelectItem[] {
    return this.achats.map(a => ({
      value: a.id,
      label: a.reference,
      sublabel: a.fournisseur?.name
    }));
  }

  get depotItems(): SelectItem[] {
    return this.depots.map(d => ({ value: d.id, label: d.name, sublabel: d.localisation }));
  }

  loadAchats(): void {
    this.stockService.getAchats().subscribe({
      next: (res: ApiResponse<Achat[]>) => {
        if (isApiSuccess(res) && res.data) {
          // Charger seulement les achats non annulés et non complètement reçus
          this.achats = res.data.filter(a => a.status !== 'annule' && a.status !== 'recu');
        }
      },
      error: () => this.showError('Erreur lors du chargement des achats')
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

  loadReceptions(): void {
    this.loading = true;
    this.stockService.getReceptions().subscribe({
      next: (res: ApiResponse<Reception[]>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.receptions = res.data;
          this.filterReceptions();
        }
      },
      error: () => {
        this.loading = false;
        this.showError('Erreur lors du chargement des réceptions');
      }
    });
  }

  filterReceptions(): void {
    this.filteredReceptions = this.receptions.filter(r =>
      !this.searchTerm ||
      r.reference.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      r.achat.reference.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
      r.depot.name.toLowerCase().includes(this.searchTerm.toLowerCase())
    );
  }

  onSearch(): void {
    this.filterReceptions();
  }

  onAchatChange(): void {
    const achatId = this.receptionForm.get('achat_id')?.value;
    if (achatId) {
      this.loading = true;
      // Trouver l'achat directement dans la liste déjà chargée (qui contient les détails)
      const selectedAchat = this.achats.find(a => a.id === Number(achatId));

      if (selectedAchat) {
        this.selectedAchatDetails = selectedAchat.details;
        this.details.clear();

        // Pré-remplir automatiquement avec tous les articles de l'achat
        this.selectedAchatDetails.forEach(achatDetail => {
          const qteRestante = this.calculateQuantiteRestante(achatDetail, selectedAchat.receptions || []);

          // N'ajouter que si il reste de la quantité à réceptionner
          if (qteRestante > 0) {
            this.details.push(this.fb.group({
              product_id: [achatDetail.product?.id, Validators.required],
              quantite: [0, [Validators.required, Validators.min(1), Validators.max(qteRestante)]],
              prix_unitaire: [achatDetail.prix_unitaire, [Validators.required, Validators.min(0)]],
              unite: [achatDetail.unite || achatDetail.product?.unite_mesure || ''],
              qte_commandee: [achatDetail.quantite], // Pour affichage
              qte_restante: [qteRestante] // Pour affichage
            }));
          }
        });

        this.loading = false;

        if (this.details.length === 0) {
          this.showError('Tous les articles de cette commande ont déjà été réceptionnés');
        }
      } else {
        // Fallback: charger depuis l'API si pas trouvé
        this.stockService.getAchat(Number(achatId)).subscribe({
          next: (res: ApiResponse<Achat>) => {
            this.loading = false;
            if (isApiSuccess(res) && res.data) {
              this.selectedAchatDetails = res.data.details;
              this.details.clear();

              // Pré-remplir automatiquement avec tous les articles de l'achat
              this.selectedAchatDetails.forEach(achatDetail => {
                const qteRestante = this.calculateQuantiteRestante(achatDetail, res.data!.receptions || []);

                if (qteRestante > 0) {
                  this.details.push(this.fb.group({
                    product_id: [achatDetail.product?.id, Validators.required],
                    quantite: [0, [Validators.required, Validators.min(1), Validators.max(qteRestante)]],
                    prix_unitaire: [achatDetail.prix_unitaire, [Validators.required, Validators.min(0)]],
                    unite: [achatDetail.unite || achatDetail.product?.unite_mesure || ''],
                    qte_commandee: [achatDetail.quantite],
                    qte_restante: [qteRestante]
                  }));
                }
              });

              if (this.details.length === 0) {
                this.showError('Tous les articles de cette commande ont déjà été réceptionnés');
              }
            }
          },
          error: () => {
            this.loading = false;
            this.showError('Erreur lors du chargement des détails de l\'achat');
          }
        });
      }
    } else {
      this.selectedAchatDetails = [];
      this.details.clear();
    }
  }

  // Calculer la quantité restante à réceptionner pour un article
  calculateQuantiteRestante(achatDetail: any, receptions: any[]): number {
    const qteCommandee = achatDetail.quantite || 0;
    let qteDejaRecue = 0;

    // Parcourir les réceptions existantes pour calculer la quantité déjà reçue
    if (receptions && receptions.length > 0) {
      receptions.forEach(reception => {
        if (reception.details) {
          reception.details.forEach((detail: any) => {
            if (detail.product_id === achatDetail.product?.id || detail.product?.id === achatDetail.product?.id) {
              qteDejaRecue += detail.quantite || 0;
            }
          });
        }
      });
    }

    return qteCommandee - qteDejaRecue;
  }

  openForm(): void {
    this.showForm = true;
    this.isEditMode = false;
    this.selectedReception = null;
    this.selectedAchatDetails = [];
    this.receptionForm.reset({
      date_reception: new Date().toISOString().split('T')[0]
    });
    this.details.clear();
  }

  closeForm(): void {
    this.showForm = false;
    this.receptionForm.reset();
    this.details.clear();
    this.selectedAchatDetails = [];
  }

  viewDetails(reception: Reception): void {
    this.loading = true;
    this.stockService.getReception(reception.id).subscribe({
      next: (res: ApiResponse<Reception>) => {
        this.loading = false;
        if (isApiSuccess(res) && res.data) {
          this.selectedReception = res.data;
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
    this.selectedReception = null;
  }

  addDetailLine(): void {
    this.details.push(this.fb.group({
      product_id: ['', Validators.required],
      quantite: [0, [Validators.required, Validators.min(1)]],
      prix_unitaire: [0, [Validators.required, Validators.min(0)]],
      unite: ['']
    }));
  }

  removeDetailLine(index: number): void {
    const detail = this.details.at(index).value;
    if (detail.id && this.isEditMode) {
      if (confirm('Voulez-vous vraiment supprimer cette ligne ?')) {
        this.stockService.deleteReceptionDetail(detail.id).subscribe({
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

  onProductChange(index: number): void {
    const productId = this.details.at(index).get('product_id')?.value;
    const achatDetail = this.selectedAchatDetails.find(d => d.product?.id === Number(productId));

    if (achatDetail) {
      this.details.at(index).patchValue({
        prix_unitaire: achatDetail.prix_unitaire,
        unite: achatDetail.unite
      });
    }
  }

  getQuantiteRestante(index: number): number {
    const detail = this.details.at(index);
    return detail?.get('qte_restante')?.value || 0;
  }

  getQuantiteCommandee(index: number): number {
    const detail = this.details.at(index);
    return detail?.get('qte_commandee')?.value || 0;
  }

  getProductName(productId: number): string {
    const achatDetail = this.selectedAchatDetails.find(d => d.product?.id === productId);
    return achatDetail?.product?.name || 'Produit inconnu';
  }

  getProductReference(productId: number): string {
    const achatDetail = this.selectedAchatDetails.find(d => d.product?.id === productId);
    return achatDetail?.product?.reference || '';
  }

  calculateDetailTotal(detail: any): number {
    return (detail.value.quantite || 0) * (detail.value.prix_unitaire || 0);
  }

  calculateTotal(): number {
    return this.details.controls.reduce((sum, detail) => sum + this.calculateDetailTotal(detail), 0);
  }

  saveReception(): void {
    if (this.receptionForm.invalid || this.details.length === 0) {
      this.showError('Veuillez remplir tous les champs et ajouter au moins un produit');
      return;
    }

    this.loading = true;
    const data = {
      ...this.receptionForm.value,
      details: this.details.value
    };

    const request = this.isEditMode && this.selectedReception
      ? this.stockService.updateReception(this.selectedReception.id, data)
      : this.stockService.createReception(data);

    request.subscribe({
      next: (res: ApiResponse<Reception>) => {
        this.loading = false;
        if (isApiSuccess(res)) {
          this.showSuccess(res.message);
          this.loadReceptions();
          this.loadAchats(); // Recharger pour mettre à jour les statuts
          this.closeForm();
        }
      },
      error: (err) => {
        this.loading = false;
        this.showError(err.error?.message || 'Erreur lors de l\'enregistrement');
      }
    });
  }

  deleteReception(reception: Reception): void {
    const dialogRef = this.dialog.open(DefaultDeleteComponent, {
      width: '450px',
      data: {
        title: 'Suppression de réception',
        message: `Voulez-vous vraiment supprimer la réception "${reception.reference}" ?`,
        messageNo: 'Annuler',
        messageYes: 'Confirmer'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.loading = true;
        this.stockService.deleteReception(reception.id).subscribe({
          next: (res: ApiResponse<null>) => {
            this.loading = false;
            if (isApiSuccess(res)) {
              this.showSuccess(res.message);
              this.loadReceptions();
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

  showSuccess(message: string): void {
    this.toastr.success(message);
  }

  showError(message: string): void {
    this.toastr.error(message);
  }
}
