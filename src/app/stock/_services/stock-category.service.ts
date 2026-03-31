import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface StockCategory {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  color: string;
}

@Injectable({
  providedIn: 'root',
})
export class StockCategoryService {
  private readonly STORAGE_KEY = 'selected_stock_category';

  private categoriesData: StockCategory[] = [
    {
      id: 'pylone',
      code: 'PYL',
      name: 'Stock Pylône',
      description: 'Gestion des pylônes et infrastructures télécoms',
      icon: 'cell_tower',
      color: '#e63946',
    },
    {
      id: 'energie',
      code: 'ENR',
      name: 'Énergie',
      description: 'Équipements énergétiques et électriques',
      icon: 'bolt',
      color: '#f59e0b',
    },
    {
      id: 'btp',
      code: 'BTP',
      name: 'BTP',
      description: 'Matériaux de construction et génie civil',
      icon: 'construction',
      color: '#2a9d8f',
    },
    {
      id: 'informatique',
      code: 'IT',
      name: 'Informatique',
      description: 'Équipements informatiques et réseaux',
      icon: 'computer',
      color: '#667eea',
    },
    {
      id: 'logistique',
      code: 'LOG',
      name: 'Logistique',
      description: 'Véhicules et équipements de transport',
      icon: 'local_shipping',
      color: '#8b5cf6',
    },
    {
      id: 'bureau',
      code: 'BUR',
      name: 'Fournitures Bureau',
      description: 'Consommables et équipements de bureau',
      icon: 'inventory_2',
      color: '#06b6d4',
    },
  ];

  private selectedCategorySubject = new BehaviorSubject<StockCategory | null>(this.loadFromStorage());
  selectedCategory$ = this.selectedCategorySubject.asObservable();

  get categories(): StockCategory[] {
    return this.categoriesData;
  }

  get selectedCategory(): StockCategory | null {
    return this.selectedCategorySubject.value;
  }

  selectCategory(category: StockCategory): void {
    this.selectedCategorySubject.next(category);
    this.saveToStorage(category);
  }

  clearSelection(): void {
    this.selectedCategorySubject.next(null);
    localStorage.removeItem(this.STORAGE_KEY);
  }

  private loadFromStorage(): StockCategory | null {
    const stored = localStorage.getItem(this.STORAGE_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return null;
      }
    }
    return null;
  }

  private saveToStorage(category: StockCategory): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(category));
  }
}
