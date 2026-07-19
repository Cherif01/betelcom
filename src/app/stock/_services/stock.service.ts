import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PublicServiceService } from '../../shared/services/public/public-service.service';
import {
  ApiResponse,
  ProductCategory,
  ProductCategoryPayload,
  Product,
  ProductPayload,
  Fournisseur,
  FournisseurPayload,
  Depot,
  DepotPayload,
  Achat,
  AchatPayload,
  Reception,
  ReceptionPayload,
  MouvementStock,
  MouvementStockPayload,
  StockDisponible,
  StockService as StockServiceModel,
  StockServicePayload,
  StockServiceAffectation,
  StockServiceAffectationPayload
} from './stock.models';

@Injectable({
  providedIn: 'root'
})
export class StockService {
  private baseUrl = 'gestion-stock';

  constructor(private publicService: PublicServiceService) {}

  // Bust the cache for the stock module after server-mutating GET endpoints
  // (switch-status, validate, cancel) so subsequent list reloads hit the API.
  private bustCache<T>(obs: Observable<T>): Observable<T> {
    return obs.pipe(tap(() => this.publicService.invalidateCache(this.baseUrl)));
  }

  // ========== CATEGORIES DE PRODUITS ==========

  getCategories(): Observable<ApiResponse<ProductCategory[]>> {
    return this.publicService.getall(this.baseUrl, 'product-categories');
  }

  getCategory(id: number): Observable<ApiResponse<ProductCategory>> {
    return this.publicService.getOne(this.baseUrl, `product-categories/${id}`);
  }

  createCategory(data: ProductCategoryPayload): Observable<ApiResponse<ProductCategory>> {
    return this.publicService.create(this.baseUrl, 'product-categories', data);
  }

  updateCategory(id: number, data: ProductCategoryPayload): Observable<ApiResponse<ProductCategory>> {
    return this.publicService.update(this.baseUrl, 'product-categories', data, id);
  }

  deleteCategory(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'product-categories', id);
  }

  switchCategoryStatus(id: number): Observable<ApiResponse<ProductCategory>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `product-categories/switch-status/${id}`));
  }

  // ========== SERVICES DE STOCK ==========

  getStockServices(): Observable<ApiResponse<StockServiceModel[]>> {
    return this.publicService.getall(this.baseUrl, 'stock-services');
  }

  getStockService(id: number): Observable<ApiResponse<StockServiceModel>> {
    return this.publicService.getOne(this.baseUrl, `stock-services/${id}`);
  }

  createStockService(data: StockServicePayload): Observable<ApiResponse<StockServiceModel>> {
    return this.publicService.create(this.baseUrl, 'stock-services', data);
  }

  updateStockService(id: number, data: StockServicePayload): Observable<ApiResponse<StockServiceModel>> {
    return this.publicService.update(this.baseUrl, 'stock-services', data, id);
  }

  deleteStockService(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'stock-services', id);
  }

  switchStockServiceStatus(id: number): Observable<ApiResponse<StockServiceModel>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `stock-services/switch-status/${id}`));
  }

  // Enregistre côté serveur le service de stock sélectionné par l'utilisateur connecté.
  // Toutes les requêtes getall du module stock seront ensuite filtrées sur ce service.
  // Un non-admin qui sélectionne un service auquel il n'est pas affecté ne verra aucune donnée.
  selectStockService(serviceId: number): Observable<ApiResponse<StockServiceModel>> {
    return this.bustCache(
      this.publicService.create(this.baseUrl, 'stock-services/select-service', {
        service_id: serviceId,
      })
    );
  }

  // ========== AFFECTATIONS DE SERVICES DE STOCK ==========
  // Endpoint réel : gestion-stock/affectations (et non /stock-service-affectations)
  private affectationsPath = 'affectations';

  getStockServiceAffectations(): Observable<ApiResponse<StockServiceAffectation[]>> {
    return this.publicService.getall(this.baseUrl, this.affectationsPath);
  }

  getStockServiceAffectation(id: number): Observable<ApiResponse<StockServiceAffectation>> {
    return this.publicService.getOne(this.baseUrl, `${this.affectationsPath}/${id}`);
  }

  createStockServiceAffectation(data: StockServiceAffectationPayload): Observable<ApiResponse<StockServiceAffectation>> {
    return this.publicService.create(this.baseUrl, this.affectationsPath, data);
  }

  updateStockServiceAffectation(id: number, data: StockServiceAffectationPayload): Observable<ApiResponse<StockServiceAffectation>> {
    return this.publicService.update(this.baseUrl, this.affectationsPath, data, id);
  }

  deleteStockServiceAffectation(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, this.affectationsPath, id);
  }

  switchStockServiceAffectationStatus(id: number): Observable<ApiResponse<StockServiceAffectation>> {
    return this.bustCache(
      this.publicService.getOne(this.baseUrl, `${this.affectationsPath}/switch-status/${id}`)
    );
  }

  // ========== PRODUITS ==========

  getProducts(): Observable<ApiResponse<Product[]>> {
    return this.publicService.getall(this.baseUrl, 'products');
  }

  getProduct(id: number): Observable<ApiResponse<Product>> {
    return this.publicService.getOne(this.baseUrl, `products/${id}`);
  }

  createProduct(data: FormData): Observable<ApiResponse<Product>> {
    return this.publicService.create(this.baseUrl, 'products', data);
  }

  updateProduct(id: number, data: FormData): Observable<ApiResponse<Product>> {
    return this.publicService.updateWithFormDataPUT(this.baseUrl, 'products', id, data);
  }

  deleteProduct(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'products', id);
  }

  switchProductStatus(id: number): Observable<ApiResponse<Product>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `products/switch-status/${id}`));
  }

  // ========== FOURNISSEURS ==========

  getFournisseurs(): Observable<ApiResponse<Fournisseur[]>> {
    return this.publicService.getall(this.baseUrl, 'fournisseurs');
  }

  getFournisseur(id: number): Observable<ApiResponse<Fournisseur>> {
    return this.publicService.getOne(this.baseUrl, `fournisseurs/${id}`);
  }

  createFournisseur(data: FormData): Observable<ApiResponse<Fournisseur>> {
    return this.publicService.create(this.baseUrl, 'fournisseurs', data);
  }

  updateFournisseur(id: number, data: FormData): Observable<ApiResponse<Fournisseur>> {
    return this.publicService.updateWithFormDataPUT(this.baseUrl, 'fournisseurs', id, data);
  }

  deleteFournisseur(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'fournisseurs', id);
  }

  switchFournisseurStatus(id: number): Observable<ApiResponse<Fournisseur>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `fournisseurs/switch-status/${id}`));
  }

  // ========== DEPOTS ==========

  getDepots(): Observable<ApiResponse<Depot[]>> {
    return this.publicService.getall(this.baseUrl, 'depots');
  }

  getDepot(id: number): Observable<ApiResponse<Depot>> {
    return this.publicService.getOne(this.baseUrl, `depots/${id}`);
  }

  createDepot(data: DepotPayload): Observable<ApiResponse<Depot>> {
    return this.publicService.create(this.baseUrl, 'depots', data);
  }

  updateDepot(id: number, data: DepotPayload): Observable<ApiResponse<Depot>> {
    return this.publicService.update(this.baseUrl, 'depots', data, id);
  }

  deleteDepot(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'depots', id);
  }

  switchDepotStatus(id: number): Observable<ApiResponse<Depot>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `depots/switch-status/${id}`));
  }

  // ========== ACHATS ==========

  getAchats(): Observable<ApiResponse<Achat[]>> {
    return this.publicService.getall(this.baseUrl, 'achats');
  }

  getAchat(id: number): Observable<ApiResponse<Achat>> {
    return this.publicService.getOne(this.baseUrl, `achats/${id}`);
  }

  createAchat(data: AchatPayload): Observable<ApiResponse<Achat>> {
    return this.publicService.create(this.baseUrl, 'achats', data);
  }

  updateAchat(id: number, data: AchatPayload): Observable<ApiResponse<Achat>> {
    return this.publicService.update(this.baseUrl, 'achats', data, id);
  }

  deleteAchat(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'achats', id);
  }

  deleteAchatDetail(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'achats/details', id);
  }

  // ========== RECEPTIONS ==========

  getReceptions(): Observable<ApiResponse<Reception[]>> {
    return this.publicService.getall(this.baseUrl, 'receptions');
  }

  getReception(id: number): Observable<ApiResponse<Reception>> {
    return this.publicService.getOne(this.baseUrl, `receptions/${id}`);
  }

  createReception(data: ReceptionPayload): Observable<ApiResponse<Reception>> {
    return this.publicService.create(this.baseUrl, 'receptions', data);
  }

  updateReception(id: number, data: ReceptionPayload): Observable<ApiResponse<Reception>> {
    return this.publicService.update(this.baseUrl, 'receptions', data, id);
  }

  deleteReception(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'receptions', id);
  }

  deleteReceptionDetail(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'receptions/details', id);
  }

  // ========== MOUVEMENTS DE STOCK ==========

  getMouvements(): Observable<ApiResponse<MouvementStock[]>> {
    return this.publicService.getall(this.baseUrl, 'mouvements-stock');
  }

  getMouvement(id: number): Observable<ApiResponse<MouvementStock>> {
    return this.publicService.getOne(this.baseUrl, `mouvements-stock/${id}`);
  }

  createMouvement(data: MouvementStockPayload): Observable<ApiResponse<MouvementStock>> {
    return this.publicService.create(this.baseUrl, 'mouvements-stock', data);
  }

  updateMouvement(id: number, data: MouvementStockPayload): Observable<ApiResponse<MouvementStock>> {
    return this.publicService.update(this.baseUrl, 'mouvements-stock', data, id);
  }

  deleteMouvement(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'mouvements-stock', id);
  }

  deleteMouvementDetail(id: number): Observable<ApiResponse<null>> {
    return this.publicService.deleteByPost(this.baseUrl, 'mouvements-stock/details', id);
  }

  validateMouvement(id: number): Observable<ApiResponse<MouvementStock>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `mouvements-stock/validate/${id}`));
  }

  cancelMouvement(id: number): Observable<ApiResponse<MouvementStock>> {
    return this.bustCache(this.publicService.getOne(this.baseUrl, `mouvements-stock/cancel/${id}`));
  }

  // ========== CONSULTATION DU STOCK ==========

  getStockDepot(depotId: number): Observable<ApiResponse<StockDisponible[]>> {
    return this.publicService.getOne(this.baseUrl, `mouvements-stock/stock-depot/${depotId}`);
  }
}
