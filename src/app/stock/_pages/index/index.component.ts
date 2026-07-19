import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { GoogleChartsModule, ChartType } from 'angular-google-charts';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { StockService } from '../../_services/stock.service';
import { StockCategoryContextService } from '../../_services/stock-category-context.service';
import {
  Achat,
  Depot,
  Fournisseur,
  MouvementStock,
  Product,
} from '../../_services/stock.models';

interface KpiCard {
  key: string;
  label: string;
  value: number;
  icon: string;
  helper?: string;
}

interface QuickAction {
  label: string;
  description: string;
  icon: string;
  route: string;
}

@Component({
  selector: 'app-stock-index',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, GoogleChartsModule],
  templateUrl: './index.component.html',
  styleUrl: './index.component.scss',
})
export class StockIndexComponent implements OnInit {
  private readonly stockService = inject(StockService);
  private readonly context = inject(StockCategoryContextService);
  private readonly router = inject(Router);

  readonly category = this.context.category;

  loading = signal(true);
  loadError = signal(false);

  private allProducts = signal<Product[]>([]);
  private allMouvements = signal<MouvementStock[]>([]);
  private allAchats = signal<Achat[]>([]);
  depots = signal<Depot[]>([]);
  fournisseurs = signal<Fournisseur[]>([]);

  // ----- Filter by active service id -----
  readonly products = computed<Product[]>(() => {
    const id = this.category()?.id;
    const list = this.allProducts();
    if (!id) return list;
    return list.filter((p) => !p.service || p.service.id === id);
  });

  readonly mouvements = computed<MouvementStock[]>(() => {
    const id = this.category()?.id;
    const list = this.allMouvements();
    if (!id) return list;
    return list.filter((m) =>
      m.details?.some((d) => !d.product?.service || d.product.service.id === id)
    );
  });

  readonly achats = computed<Achat[]>(() => {
    const id = this.category()?.id;
    const list = this.allAchats();
    if (!id) return list;
    return list.filter((a) =>
      a.details?.some((d) => !d.product?.service || d.product.service.id === id)
    );
  });

  readonly kpis = computed<KpiCard[]>(() => {
    const products = this.products();
    const depots = this.depots();
    const mouvements = this.mouvements();
    const achats = this.achats();
    const lowStock = products.filter(
      (p) => (p.stock_actuel ?? 0) <= (p.stock_minimum ?? 0)
    ).length;
    const pendingMov = mouvements.filter((m) => m.status === 'en_attente').length;
    const pendingAchat = achats.filter((a) => a.status === 'en_attente').length;
    const stockValue = achats.reduce((acc, a) => acc + (a.total ?? 0), 0);

    return [
      {
        key: 'products',
        label: 'Produits',
        value: products.length,
        icon: 'inventory_2',
        helper: `${products.filter((p) => p.status).length} actifs`,
      },
      {
        key: 'depots',
        label: 'Dépôts',
        value: depots.length,
        icon: 'warehouse',
        helper: `${depots.filter((d) => d.status).length} actifs`,
      },
      {
        key: 'movements',
        label: 'Mouvements',
        value: mouvements.length,
        icon: 'swap_horiz',
        helper: pendingMov
          ? `${pendingMov} en attente`
          : 'Aucun en attente',
      },
      {
        key: 'achats',
        label: 'Achats',
        value: achats.length,
        icon: 'shopping_cart',
        helper: pendingAchat
          ? `${pendingAchat} en attente`
          : `${this.formatCurrency(stockValue)} cumulé`,
      },
      {
        key: 'alerts',
        label: 'Alertes stock',
        value: lowStock,
        icon: 'warning_amber',
        helper: lowStock
          ? 'Réapprovisionnement requis'
          : 'Niveaux corrects',
      },
      {
        key: 'fournisseurs',
        label: 'Fournisseurs',
        value: this.fournisseurs().length,
        icon: 'store',
        helper: `${this.fournisseurs().filter((f) => f.status).length} actifs`,
      },
    ];
  });

  readonly recentMouvements = computed(() =>
    [...this.mouvements()]
      .sort(
        (a, b) =>
          new Date(b.date_mouvement).getTime() -
          new Date(a.date_mouvement).getTime()
      )
      .slice(0, 5)
  );

  readonly stockAlerts = computed(() =>
    this.products()
      .filter((p) => (p.stock_actuel ?? 0) <= (p.stock_minimum ?? 0))
      .slice(0, 5)
  );

  readonly recentAchats = computed(() =>
    [...this.achats()]
      .sort(
        (a, b) =>
          new Date(b.date_achat).getTime() - new Date(a.date_achat).getTime()
      )
      .slice(0, 4)
  );

  // ============== CHART DATA ==============
  readonly pieChartType = ChartType.PieChart;
  readonly columnChartType = ChartType.ColumnChart;
  readonly barChartType = ChartType.BarChart;
  readonly lineChartType = ChartType.LineChart;

  // Mouvement type distribution (transfert vs consommation, valide only)
  readonly movementTypeChartData = computed<(string | number)[][]>(() => {
    const list = this.mouvements();
    const transfert = list.filter((m) => m.type === 'transfert').length;
    const consommation = list.filter((m) => m.type === 'consommation').length;
    if (!transfert && !consommation) return [['Aucun', 0]];
    return [
      ['Transferts', transfert],
      ['Consommations', consommation],
    ];
  });

  readonly movementTypeChartOptions = {
    pieHole: 0.6,
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#4338ca', '#dc2626'],
    backgroundColor: 'transparent',
    chartArea: { width: '92%', height: '78%' },
    pieSliceTextStyle: { fontSize: 11, fontName: 'Inter', color: '#fff' },
    animation: { startup: true, duration: 700, easing: 'out' },
  };

  // Mouvement status (en_attente / valide / annule)
  readonly movementStatusChartData = computed<(string | number)[][]>(() => {
    const list = this.mouvements();
    const valide = list.filter((m) => m.status === 'valide').length;
    const attente = list.filter((m) => m.status === 'en_attente').length;
    const annule = list.filter((m) => m.status === 'annule').length;
    if (!valide && !attente && !annule) return [['Aucun', 0]];
    return [
      ['Validés', valide],
      ['En attente', attente],
      ['Annulés', annule],
    ];
  });

  readonly movementStatusChartOptions = {
    pieHole: 0.6,
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#047857', '#b45309', '#b91c1c'],
    backgroundColor: 'transparent',
    chartArea: { width: '92%', height: '78%' },
    pieSliceTextStyle: { fontSize: 11, fontName: 'Inter', color: '#fff' },
    animation: { startup: true, duration: 700, easing: 'out' },
  };

  // Movements per depot (source) — top 6 depots
  readonly movementsPerDepotChartData = computed<(string | number)[][]>(() => {
    const list = this.mouvements();
    const counts = new Map<string, number>();
    list.forEach((m) => {
      const name = m.depotSource?.name ?? 'Inconnu';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    });
    const rows = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => [name, count]);
    return rows.length ? rows : [['Aucun mouvement', 0]];
  });

  readonly movementsPerDepotChartOptions = {
    legend: { position: 'none' },
    colors: ['#475569'],
    backgroundColor: 'transparent',
    chartArea: { width: '70%', height: '82%' },
    hAxis: {
      textStyle: { fontSize: 11, color: '#64748b', fontName: 'Inter' },
      gridlines: { color: '#f1f5f9' },
      minValue: 0,
    },
    vAxis: { textStyle: { fontSize: 11, color: '#0f172a', fontName: 'Inter' } },
    animation: { startup: true, duration: 700, easing: 'out' },
    bar: { groupWidth: '60%' },
  };

  // Mouvements per month (last 6 months) — line chart
  readonly movementTrendChartData = computed<(string | number)[][]>(() => {
    const list = this.mouvements();
    const buckets = new Map<string, { transfert: number; conso: number }>();
    const months: string[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push(key);
      buckets.set(key, { transfert: 0, conso: 0 });
    }
    list.forEach((m) => {
      const d = new Date(m.date_mouvement);
      if (Number.isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = buckets.get(key);
      if (!bucket) return;
      if (m.type === 'transfert') bucket.transfert++;
      else bucket.conso++;
    });
    return months.map((key) => {
      const label = this.formatMonthLabel(key);
      const bucket = buckets.get(key) ?? { transfert: 0, conso: 0 };
      return [label, bucket.transfert, bucket.conso];
    });
  });

  readonly movementTrendChartColumns = [
    'Mois',
    'Transferts',
    'Consommations',
  ];

  readonly movementTrendChartOptions = {
    legend: { position: 'bottom', textStyle: { fontSize: 11, fontName: 'Inter' } },
    colors: ['#4338ca', '#dc2626'],
    backgroundColor: 'transparent',
    chartArea: { width: '85%', height: '70%' },
    hAxis: {
      textStyle: { fontSize: 11, color: '#64748b', fontName: 'Inter' },
      gridlines: { color: '#f1f5f9' },
    },
    vAxis: {
      textStyle: { fontSize: 11, color: '#64748b', fontName: 'Inter' },
      gridlines: { color: '#f1f5f9' },
      minValue: 0,
    },
    curveType: 'function',
    pointSize: 6,
    lineWidth: 2,
    animation: { startup: true, duration: 800, easing: 'out' },
  };

  // Top products by stock value (qty * stock_minimum as proxy when no price)
  readonly topProductsChartData = computed<(string | number)[][]>(() => {
    const list = [...this.products()]
      .sort((a, b) => (b.stock_actuel ?? 0) - (a.stock_actuel ?? 0))
      .slice(0, 6);
    if (!list.length) return [['Aucun produit', 0]];
    return list.map((p) => [p.name, p.stock_actuel ?? 0]);
  });

  readonly topProductsChartOptions = {
    legend: { position: 'none' },
    colors: ['#0f766e'],
    backgroundColor: 'transparent',
    chartArea: { width: '60%', height: '82%' },
    hAxis: {
      textStyle: { fontSize: 10, color: '#64748b', fontName: 'Inter' },
      gridlines: { color: '#f1f5f9' },
      minValue: 0,
    },
    vAxis: { textStyle: { fontSize: 11, color: '#0f172a', fontName: 'Inter' } },
    animation: { startup: true, duration: 700, easing: 'out' },
    bar: { groupWidth: '60%' },
  };

  readonly quickActions: QuickAction[] = [
    {
      label: 'Nouveau produit',
      description: "Référencer un article",
      icon: 'add_box',
      route: '/stock/produits',
    },
    {
      label: 'Saisir un achat',
      description: 'Commande fournisseur',
      icon: 'shopping_cart',
      route: '/stock/achats',
    },
    {
      label: 'Réceptionner',
      description: "Entrée d'une livraison",
      icon: 'input',
      route: '/stock/receptions',
    },
    {
      label: 'Mouvement de stock',
      description: 'Transfert / consommation',
      icon: 'sync_alt',
      route: '/stock/mouvements',
    },
  ];

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.loadError.set(false);

    forkJoin({
      products: this.stockService.getProducts().pipe(catchError(() => of(null))),
      depots: this.stockService.getDepots().pipe(catchError(() => of(null))),
      fournisseurs: this.stockService
        .getFournisseurs()
        .pipe(catchError(() => of(null))),
      mouvements: this.stockService
        .getMouvements()
        .pipe(catchError(() => of(null))),
      achats: this.stockService.getAchats().pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.allProducts.set((res.products?.data as Product[]) ?? []);
          this.depots.set((res.depots?.data as Depot[]) ?? []);
          this.fournisseurs.set(
            (res.fournisseurs?.data as Fournisseur[]) ?? []
          );
          this.allMouvements.set(
            (res.mouvements?.data as MouvementStock[]) ?? []
          );
          this.allAchats.set((res.achats?.data as Achat[]) ?? []);
        },
        error: () => this.loadError.set(true),
      });
  }

  navigate(route: string): void {
    this.router.navigateByUrl(route);
  }

  changeCategory(): void {
    this.router.navigateByUrl('/stock/categories');
  }

  movementStatusLabel(status: MouvementStock['status']): string {
    switch (status) {
      case 'valide':
        return 'Validé';
      case 'annule':
        return 'Annulé';
      default:
        return 'En attente';
    }
  }

  achatStatusLabel(status: Achat['status']): string {
    switch (status) {
      case 'recu':
        return 'Reçu';
      case 'partiellement_recu':
        return 'Partiel';
      case 'annule':
        return 'Annulé';
      default:
        return 'En attente';
    }
  }

  private formatCurrency(value: number): string {
    if (!value) return '0 F';
    return `${Math.round(value).toLocaleString('fr-FR')} F`;
  }

  private formatMonthLabel(key: string): string {
    const [y, m] = key.split('-');
    const months = [
      'Jan',
      'Fév',
      'Mar',
      'Avr',
      'Mai',
      'Juin',
      'Juil',
      'Août',
      'Sep',
      'Oct',
      'Nov',
      'Déc',
    ];
    const idx = Math.max(0, Math.min(11, Number(m) - 1));
    return `${months[idx]} ${y.slice(2)}`;
  }
}
