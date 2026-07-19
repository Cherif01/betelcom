import {
  Component,
  OnInit,
  HostListener,
  HostBinding,
  computed,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter, map, startWith } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';
import { StockNavbarComponent } from '../stock-navbar/stock-navbar.component';
import { StockSidebarComponent } from '../stock-sidebar/stock-sidebar.component';
import { StockCategoryContextService } from '../../_services/stock-category-context.service';
import { StockService } from '../../_services/stock.service';
import { isApiSuccess } from '../../_services/stock.models';

@Component({
  selector: 'app-stock-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    StockNavbarComponent,
    StockSidebarComponent,
  ],
  templateUrl: './stock-layout.component.html',
  styleUrl: './stock-layout.component.scss',
})
export class StockLayoutComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly context = inject(StockCategoryContextService);
  private readonly stockApi = inject(StockService);

  sidebarOpen = true;
  isMobile = false;
  private initialLoad = true;

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly isCategoriesPage = computed(() =>
    (this.currentUrl() || '').startsWith('/stock/categories'),
  );

  readonly category = this.context.category;

  // Couleurs par module (sidebar items) — doivent rester synchronisées avec stock-sidebar.component.ts
  private readonly MODULE_COLORS: Record<string, { primary: string; rgb: string }> = {
    dashboard:    { primary: '#4F46E5', rgb: '79, 70, 229' },
    produits:     { primary: '#2563EB', rgb: '37, 99, 235' },
    fournisseurs: { primary: '#059669', rgb: '5, 150, 105' },
    depots:       { primary: '#D97706', rgb: '217, 119, 6' },
    achats:       { primary: '#E11D48', rgb: '225, 29, 72' },
    receptions:   { primary: '#7C3AED', rgb: '124, 58, 237' },
    mouvements:   { primary: '#0891B2', rgb: '8, 145, 178' },
    parametres:   { primary: '#475569', rgb: '71, 85, 105' },
  };

  readonly activeModule = computed(() => {
    const segment = (this.currentUrl() || '').split('?')[0].split('/')[2] || '';
    return this.MODULE_COLORS[segment] ?? { primary: '#475569', rgb: '71, 85, 105' };
  });

  @HostBinding('style.--stock-primary') get primaryVar() {
    return this.category()?.palette.primary ?? '#475569';
  }
  @HostBinding('style.--stock-secondary') get secondaryVar() {
    return this.category()?.palette.secondary ?? '#64748B';
  }
  @HostBinding('style.--stock-primary-rgb') get primaryRgbVar() {
    return this.category()?.palette.primaryRgb ?? '71, 85, 105';
  }
  @HostBinding('style.--stock-gradient') get gradientVar() {
    return (
      this.category()?.palette.gradient ??
      'linear-gradient(135deg, #334155 0%, #64748B 100%)'
    );
  }
  @HostBinding('style.--stock-accent') get accentVar() {
    return this.category()?.palette.accent ?? '#1e293b';
  }

  @HostBinding('attr.data-stock-service') get categoryAttr() {
    return this.category()?.id ?? 'default';
  }

  @HostBinding('style.--module-primary') get moduleColorVar() {
    return this.activeModule().primary;
  }
  @HostBinding('style.--module-primary-rgb') get moduleColorRgbVar() {
    return this.activeModule().rgb;
  }

  ngOnInit() {
    this.checkScreenSize();
    this.initialLoad = false;
    this.restoreServerSelection();
  }

  /**
   * Au refresh de page, le contexte serveur de sélection est perdu.
   * Si un service est restauré depuis localStorage, on le re-soumet au serveur
   * pour rétablir le filtrage des getall sur ce service.
   * En cas d'échec (perte d'accès, service inactif…), on retourne au choix de service.
   */
  private restoreServerSelection(): void {
    const current = this.context.category();
    if (!current) return;
    if (this.isCategoriesPage()) return; // pas besoin sur la page de sélection

    this.stockApi.selectStockService(current.id).subscribe({
      next: (res) => {
        if (!isApiSuccess(res)) {
          this.context.clear();
          this.router.navigateByUrl('/stock/categories');
        }
      },
      error: () => {
        this.context.clear();
        this.router.navigateByUrl('/stock/categories');
      },
    });
  }

  @HostListener('window:resize')
  onResize() {
    const wasMobile = this.isMobile;
    this.isMobile = window.innerWidth < 1024;

    if (wasMobile !== this.isMobile && this.initialLoad === false) {
      if (!this.isMobile) {
        this.sidebarOpen = true;
      }
    }
  }

  checkScreenSize() {
    this.isMobile = window.innerWidth < 1024;
    if (this.isMobile) {
      this.sidebarOpen = false;
    } else {
      this.sidebarOpen = true;
    }
  }

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar() {
    this.sidebarOpen = false;
  }

  changeCategory() {
    this.router.navigateByUrl('/stock/categories');
  }
}
