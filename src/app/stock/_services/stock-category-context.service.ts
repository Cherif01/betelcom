import { Injectable, computed, signal } from '@angular/core';
import { StockService } from './stock.models';

export interface StockServicePalette {
  primary: string;
  secondary: string;
  primaryRgb: string;
  gradient: string;
  accent: string;
  icon: string;
}

export interface ActiveStockService {
  id: number;
  libelle: string;
  description: string | null;
  palette: StockServicePalette;
}

// Muted palette (softer than the previous vibrant gradients).
// Each entry is a Tailwind-inspired "deep + medium" pair.
const SERVICE_PALETTES: StockServicePalette[] = [
  {
    primary: '#475569',
    secondary: '#64748B',
    primaryRgb: '71, 85, 105',
    gradient: 'linear-gradient(135deg, #334155 0%, #64748B 100%)',
    accent: '#1E293B',
    icon: 'inventory_2',
  },
  {
    primary: '#0F766E',
    secondary: '#14B8A6',
    primaryRgb: '15, 118, 110',
    gradient: 'linear-gradient(135deg, #115E59 0%, #14B8A6 100%)',
    accent: '#134E4A',
    icon: 'cell_tower',
  },
  {
    primary: '#4338CA',
    secondary: '#6366F1',
    primaryRgb: '67, 56, 202',
    gradient: 'linear-gradient(135deg, #3730A3 0%, #6366F1 100%)',
    accent: '#312E81',
    icon: 'bolt',
  },
  {
    primary: '#B45309',
    secondary: '#D97706',
    primaryRgb: '180, 83, 9',
    gradient: 'linear-gradient(135deg, #92400E 0%, #D97706 100%)',
    accent: '#78350F',
    icon: 'engineering',
  },
  {
    primary: '#9F1239',
    secondary: '#E11D48',
    primaryRgb: '159, 18, 57',
    gradient: 'linear-gradient(135deg, #881337 0%, #E11D48 100%)',
    accent: '#4C0519',
    icon: 'settings_input_component',
  },
  {
    primary: '#0E7490',
    secondary: '#06B6D4',
    primaryRgb: '14, 116, 144',
    gradient: 'linear-gradient(135deg, #155E75 0%, #06B6D4 100%)',
    accent: '#164E63',
    icon: 'lan',
  },
  {
    primary: '#047857',
    secondary: '#10B981',
    primaryRgb: '4, 120, 87',
    gradient: 'linear-gradient(135deg, #065F46 0%, #10B981 100%)',
    accent: '#064E3B',
    icon: 'eco',
  },
  {
    primary: '#7C2D12',
    secondary: '#C2410C',
    primaryRgb: '124, 45, 18',
    gradient: 'linear-gradient(135deg, #7C2D12 0%, #C2410C 100%)',
    accent: '#431407',
    icon: 'construction',
  },
];

const STORAGE_KEY = 'stock_selected_service_id';

const DEFAULT_PALETTE: StockServicePalette = SERVICE_PALETTES[0];

@Injectable({ providedIn: 'root' })
export class StockCategoryContextService {
  private readonly _serviceId = signal<number | null>(this.readFromStorage());
  private readonly _service = signal<ActiveStockService | null>(null);

  readonly serviceId = this._serviceId.asReadonly();
  readonly service = this._service.asReadonly();

  readonly category = computed<ActiveStockService | null>(() => this._service());

  paletteFor(service: Pick<StockService, 'id'>): StockServicePalette {
    if (!service?.id) return DEFAULT_PALETTE;
    const index = (service.id - 1 + SERVICE_PALETTES.length) % SERVICE_PALETTES.length;
    return SERVICE_PALETTES[index];
  }

  toActiveService(service: StockService): ActiveStockService {
    return {
      id: service.id,
      libelle: service.libelle,
      description: service.description,
      palette: this.paletteFor(service),
    };
  }

  setService(service: StockService): void {
    const active = this.toActiveService(service);
    this._service.set(active);
    this._serviceId.set(active.id);
    try {
      localStorage.setItem(STORAGE_KEY, String(active.id));
    } catch {}
  }

  // Refresh the active service from a fresh list (e.g. after an API reload).
  syncFromList(services: StockService[]): ActiveStockService | null {
    const id = this._serviceId();
    if (!id) {
      this._service.set(null);
      return null;
    }
    const match = services.find((s) => s.id === id);
    if (!match) {
      this.clear();
      return null;
    }
    const active = this.toActiveService(match);
    this._service.set(active);
    return active;
  }

  clear(): void {
    this._service.set(null);
    this._serviceId.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  private readFromStorage(): number | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const id = stored ? Number(stored) : NaN;
      return Number.isFinite(id) && id > 0 ? id : null;
    } catch {}
    return null;
  }
}
