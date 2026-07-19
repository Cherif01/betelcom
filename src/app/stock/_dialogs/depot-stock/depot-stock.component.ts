import {
  Component,
  HostBinding,
  Inject,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialogModule,
} from '@angular/material/dialog';
import { StockService } from '../../_services/stock.service';
import {
  Depot,
  StockDisponible,
  isApiSuccess,
} from '../../_services/stock.models';
import { StockCategoryContextService } from '../../_services/stock-category-context.service';

export interface DepotStockDialogData {
  depot: Depot;
}

type StockFilter = 'all' | 'low' | 'normal';
type StockSort = 'name' | 'qty-desc' | 'qty-asc';

const LOW_STOCK_THRESHOLD = 5;

@Component({
  selector: 'app-depot-stock-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDialogModule],
  templateUrl: './depot-stock.component.html',
  styleUrl: './depot-stock.component.scss',
})
export class DepotStockDialogComponent implements OnInit {
  private readonly stockService = inject(StockService);
  private readonly dialogRef = inject<MatDialogRef<DepotStockDialogComponent>>(
    MatDialogRef
  );
  private readonly context = inject(StockCategoryContextService);

  readonly depot: Depot;
  loading = signal(true);
  loadError = signal<string | null>(null);
  stock = signal<StockDisponible[]>([]);

  searchTerm = signal('');
  filter = signal<StockFilter>('all');
  sort = signal<StockSort>('qty-desc');

  @HostBinding('style.--stock-primary') get primaryVar() {
    return this.context.category()?.palette.primary ?? '#475569';
  }
  @HostBinding('style.--stock-primary-rgb') get primaryRgbVar() {
    return this.context.category()?.palette.primaryRgb ?? '71, 85, 105';
  }

  constructor(@Inject(MAT_DIALOG_DATA) data: DepotStockDialogData) {
    this.depot = data.depot;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.stockService.getStockDepot(this.depot.id).subscribe({
      next: (res) => {
        this.loading.set(false);
        if (isApiSuccess(res)) {
          this.stock.set(res.data ?? []);
        } else {
          this.loadError.set(res.message || 'Aucun stock disponible');
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(
          err?.error?.message || 'Impossible de charger le stock du dépôt'
        );
      },
    });
  }

  // ============ STATS ============
  readonly totalItems = computed(() =>
    this.stock().reduce((acc, s) => acc + (s.quantite_disponible ?? 0), 0)
  );

  readonly totalProducts = computed(() => this.stock().length);

  readonly lowStockCount = computed(
    () =>
      this.stock().filter(
        (s) => (s.quantite_disponible ?? 0) <= LOW_STOCK_THRESHOLD
      ).length
  );

  readonly fillRate = computed(() => {
    const cap = this.depot.capacite_max ?? 0;
    if (!cap) return null;
    return Math.min(100, Math.round((this.totalItems() / cap) * 100));
  });

  // ============ FILTERED + SORTED LIST ============
  readonly filteredStock = computed<StockDisponible[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const filter = this.filter();
    const sort = this.sort();

    let result = this.stock();
    if (term) {
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          s.reference.toLowerCase().includes(term) ||
          s.unite_mesure?.toLowerCase().includes(term)
      );
    }
    if (filter === 'low') {
      result = result.filter(
        (s) => (s.quantite_disponible ?? 0) <= LOW_STOCK_THRESHOLD
      );
    } else if (filter === 'normal') {
      result = result.filter(
        (s) => (s.quantite_disponible ?? 0) > LOW_STOCK_THRESHOLD
      );
    }
    const sorted = [...result];
    if (sort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'qty-asc') {
      sorted.sort(
        (a, b) => (a.quantite_disponible ?? 0) - (b.quantite_disponible ?? 0)
      );
    } else {
      sorted.sort(
        (a, b) => (b.quantite_disponible ?? 0) - (a.quantite_disponible ?? 0)
      );
    }
    return sorted;
  });

  isLow(qty: number): boolean {
    return qty <= LOW_STOCK_THRESHOLD;
  }

  setFilter(f: StockFilter): void {
    this.filter.set(f);
  }

  setSort(s: StockSort): void {
    this.sort.set(s);
  }

  onSearch(value: string): void {
    this.searchTerm.set(value);
  }

  close(): void {
    this.dialogRef.close();
  }
}
