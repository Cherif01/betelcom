import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Filiale {
  id: string;
  code: string;
  name: string;
  country: string;
  flag: string;
  color: string;
}

@Injectable({
  providedIn: 'root',
})
export class FilialeService {
  private readonly STORAGE_KEY = 'selected_filiale';

  private filialesData: Filiale[] = [
    {
      id: 'gn',
      code: 'GN',
      name: 'Guinée',
      country: 'République de Guinée',
      flag: '🇬🇳',
      color: '#e63946',
    },
    {
      id: 'ml',
      code: 'ML',
      name: 'Mali',
      country: 'République du Mali',
      flag: '🇲🇱',
      color: '#2a9d8f',
    },
    {
      id: 'sn',
      code: 'SN',
      name: 'Sénégal',
      country: 'République du Sénégal',
      flag: '🇸🇳',
      color: '#e9c46a',
    },
    {
      id: 'ne',
      code: 'NE',
      name: 'Niger',
      country: 'République du Niger',
      flag: '🇳🇪',
      color: '#f4a261',
    },
    {
      id: 'sl',
      code: 'SL',
      name: 'Sierra Leone',
      country: 'République de Sierra Leone',
      flag: '🇸🇱',
      color: '#3b82f6',
    },
    {
      id: 'bj',
      code: 'BJ',
      name: 'Bénin',
      country: 'République du Bénin',
      flag: '🇧🇯',
      color: '#10b981',
    },
    {
      id: 'ci',
      code: 'CI',
      name: 'Côte d\'Ivoire',
      country: 'République de Côte d\'Ivoire',
      flag: '🇨🇮',
      color: '#f97316',
    },
    {
      id: 'gm',
      code: 'GM',
      name: 'Gambie',
      country: 'République de Gambie',
      flag: '🇬🇲',
      color: '#8b5cf6',
    },
  ];

  private selectedFilialeSubject = new BehaviorSubject<Filiale | null>(this.loadFromStorage());
  selectedFiliale$ = this.selectedFilialeSubject.asObservable();

  get filiales(): Filiale[] {
    return this.filialesData;
  }

  get selectedFiliale(): Filiale | null {
    return this.selectedFilialeSubject.value;
  }

  selectFiliale(filiale: Filiale): void {
    this.selectedFilialeSubject.next(filiale);
    this.saveToStorage(filiale);
  }

  clearSelection(): void {
    this.selectedFilialeSubject.next(null);
    localStorage.removeItem(this.STORAGE_KEY);
  }

  private loadFromStorage(): Filiale | null {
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

  private saveToStorage(filiale: Filiale): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filiale));
  }
}
