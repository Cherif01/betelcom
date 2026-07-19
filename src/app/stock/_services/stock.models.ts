// Interfaces pour le module Gestion de Stock

// Interface utilisateur (pour les relations)
export interface User {
  id: number;
  name: string;
  firstname?: string;
  lastname?: string;
  email: string;
  telephone: string | null;
  adresse: string | null;
  role: string;
}

// Service de stock (regroupement métier des produits)
export interface StockService {
  id: number;
  libelle: string;
  description: string | null;
  status: boolean;
  products?: Product[];
  products_count?: number;
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Affectation d'un utilisateur à un service de stock
export type StockServiceAffectationRole = 'responsable' | 'gerant';

export interface StockServiceAffectation {
  id: number;
  role: StockServiceAffectationRole;
  status: boolean;
  service: Pick<StockService, 'id' | 'libelle' | 'description' | 'status'>;
  user: User;
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Catégorie de produit
export interface ProductCategory {
  id: number;
  name: string;
  description: string | null;
  status: boolean;
  products_count?: number;
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Produit
export interface Product {
  id: number;
  reference: string;
  name: string;
  description: string | null;
  unite_mesure: string;
  stock_minimum: number;
  stock_actuel?: number;
  status: boolean;
  image: string | null;
  category: ProductCategory;
  service?: Pick<StockService, 'id' | 'libelle' | 'description' | 'status'> | null;
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Fournisseur
export interface Fournisseur {
  id: number;
  name: string;
  email: string | null;
  telephone: string;
  ville: string | null;
  pays: string | null;
  adresse: string | null;
  avatar: string | null;
  status: boolean;
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Dépôt (Entrepôt)
export interface Depot {
  id: number;
  reference: string;
  name: string;
  description: string | null;
  localisation: string;
  capacite_max: number | null;
  status: boolean;
  responsable?: User | null;
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Détail d'achat
export interface AchatDetail {
  id?: number;
  achat_id?: number;
  product_id: number;
  quantite: number;
  prix_unitaire: number;
  unite?: string;
  sous_total?: number;
  product?: Product;
  createdBy?: User;
  updatedBy?: User | null;
  created_at?: string;
  updated_at?: string;
}

// Achat
export interface Achat {
  id: number;
  reference: string;
  date_achat: string;
  status: 'en_attente' | 'partiellement_recu' | 'recu' | 'annule';
  notes: string | null;
  total?: number;
  fournisseur: Fournisseur;
  details: AchatDetail[];
  receptions?: Reception[];
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Détail de réception
export interface ReceptionDetail {
  id?: number;
  reception_id?: number;
  product_id: number;
  quantite: number;
  prix_unitaire: number;
  unite?: string;
  sous_total?: number;
  product?: Product;
  createdBy?: User;
  updatedBy?: User | null;
  created_at?: string;
  updated_at?: string;
}

// Réception
export interface Reception {
  id: number;
  reference: string;
  date_reception: string;
  notes: string | null;
  total?: number;
  achat: {
    id: number;
    reference: string;
    status: string;
  };
  depot: {
    id: number;
    reference: string;
    name: string;
  };
  details: ReceptionDetail[];
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Détail de mouvement de stock
export interface MouvementStockDetail {
  id?: number;
  mouvement_stock_id?: number;
  product_id: number;
  quantite: number;
  product?: Product;
  createdBy?: User;
  updatedBy?: User | null;
  created_at?: string;
  updated_at?: string;
}

// Mouvement de stock
export interface MouvementStock {
  id: number;
  reference: string;
  type: 'transfert' | 'consommation';
  motif: string | null;
  date_mouvement: string;
  status: 'en_attente' | 'valide' | 'annule';
  notes: string | null;
  depotSource: {
    id: number;
    reference: string;
    name: string;
  };
  depotDestination?: {
    id: number;
    reference: string;
    name: string;
  } | null;
  details: MouvementStockDetail[];
  createdBy?: User;
  updatedBy?: User | null;
  created_at: string;
  updated_at: string;
}

// Stock disponible
export interface StockDisponible {
  product_id: number;
  reference: string;
  name: string;
  unite_mesure: string;
  image: string | null;
  quantite_disponible: number;
}

// Réponse API générique
export interface ApiResponse<T> {
  success?: boolean;
  status?: number;
  data?: T;
  message: string;
}

// Helper pour vérifier le succès d'une réponse API
export function isApiSuccess<T>(response: ApiResponse<T>): boolean {
  return response.success === true || response.status === 1;
}

// Payload pour créer/modifier une catégorie
export interface ProductCategoryPayload {
  name: string;
  description?: string;
}

// Payload pour créer/modifier un produit
export interface ProductPayload {
  reference?: string;
  name: string;
  description?: string;
  category_id: number;
  service_id: number;
  unite_mesure: string;
  stock_minimum: number;
  image?: File;
}

// Payload pour créer/modifier un service de stock
export interface StockServicePayload {
  libelle: string;
  description?: string;
}

// Payload pour créer/modifier une affectation de service de stock
export interface StockServiceAffectationPayload {
  service_id: number;
  user_id: number;
  role: StockServiceAffectationRole;
}

// Payload pour créer/modifier un fournisseur
export interface FournisseurPayload {
  name: string;
  email?: string;
  telephone: string;
  ville?: string;
  pays?: string;
  adresse?: string;
  avatar?: File;
}

// Payload pour créer/modifier un dépôt
export interface DepotPayload {
  reference?: string;
  name: string;
  description?: string;
  localisation: string;
  responsable_id?: number;
  capacite_max?: number;
}

// Payload pour créer/modifier un achat
export interface AchatPayload {
  fournisseur_id: number;
  date_achat?: string;
  notes?: string;
  details: {
    id?: number;
    product_id: number;
    quantite: number;
    prix_unitaire: number;
    unite?: string;
  }[];
}

// Payload pour créer/modifier une réception
export interface ReceptionPayload {
  achat_id: number;
  depot_id: number;
  date_reception: string;
  notes?: string;
  details: {
    product_id: number;
    quantite: number;
    prix_unitaire: number;
    unite?: string;
  }[];
}

// Payload pour créer/modifier un mouvement de stock
export interface MouvementStockPayload {
  type: 'transfert' | 'consommation';
  depot_source_id: number;
  depot_destination_id?: number;
  motif?: string;
  date_mouvement: string;
  notes?: string;
  details: {
    product_id: number;
    quantite: number;
  }[];
}
