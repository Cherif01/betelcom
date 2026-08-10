import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { StockService } from '../../_services/stock.service';
import {
  StockCategoryContextService,
  StockServicePalette,
} from '../../_services/stock-category-context.service';
import {
  StockService as StockServiceModel,
  StockServiceAffectation,
  isApiSuccess,
} from '../../_services/stock.models';
import { AffectationsDialogComponent } from '../../_dialogs/affectations/affectations.component';

interface ServiceCard {
  service: StockServiceModel;
  palette: StockServicePalette;
  productsCount: number;
  affectationsCount: number;
}

@Component({
  selector: 'app-stock-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss',
})
export class StockCategoriesComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly stockService = inject(StockService);
  private readonly context = inject(StockCategoryContextService);
  private readonly dialog = inject(MatDialog);
  private readonly toastr = inject(ToastrService);

  readonly isAdmin = signal(this.detectAdmin());
  readonly isSuperAdmin = signal(this.detectSuperAdmin());

  loading = signal(true);
  loadError = signal<string | null>(null);
  services = signal<StockServiceModel[]>([]);
  affectations = signal<StockServiceAffectation[]>([]);

  // ----- Création d'un service de stock (super-admin uniquement, quand la liste est vide) -----
  showCreateForm = signal(false);
  createLibelle = signal('');
  createDescription = signal('');
  creating = signal(false);

  // IDs des services de stock auxquels l'utilisateur est affecté (depuis localStorage.user.stock_services)
  private readonly userStockServiceIds = signal<Set<number>>(this.readUserStockServiceIds());

  loadingServiceId: number | null = null;

  readonly cards = computed<ServiceCard[]>(() => {
    const isAdmin = this.isAdmin();
    const affectedIds = this.userStockServiceIds();
    const affectations = this.affectations();

    const affectationsByService = new Map<number, number>();
    for (const a of affectations) {
      const sid = a?.service?.id;
      if (!sid) continue;
      affectationsByService.set(sid, (affectationsByService.get(sid) ?? 0) + 1);
    }

    return this.services()
      .filter((s) => s.status)
      // Non-admin : ne voit que les services auxquels il est affecté
      .filter((s) => isAdmin || affectedIds.has(s.id))
      .map((service) => ({
        service,
        palette: this.context.paletteFor(service),
        productsCount:
          service.products?.length ?? service.products_count ?? 0,
        affectationsCount: affectationsByService.get(service.id) ?? 0,
      }));
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      services: this.stockService.getStockServices(),
      affectations: this.stockService
        .getStockServiceAffectations()
        .pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ services, affectations }) => {
        this.loading.set(false);
        if (isApiSuccess(services) && services.data) {
          this.services.set(services.data);
          this.context.syncFromList(services.data);
        } else {
          this.services.set([]);
        }

        if (affectations && isApiSuccess(affectations) && affectations.data) {
          this.affectations.set(affectations.data);
        } else {
          this.affectations.set([]);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(
          err?.error?.message ||
            'Impossible de charger la liste des services de stock'
        );
      },
    });
  }

  selectService(card: ServiceCard): void {
    if (this.loadingServiceId) return;
    this.loadingServiceId = card.service.id;

    // Trace pour vérifier le payload envoyé (visible dans la console + onglet Network)
    const payload = { service_id: card.service.id };
    console.log('[select-service] POST gestion-stock/stock-services/select-service', payload);

    // Enregistre le choix côté serveur — ce contexte filtre toutes les requêtes getall
    // du module stock. Un non-admin non affecté à ce service ne verra aucune donnée.
    this.stockService.selectStockService(card.service.id).subscribe({
      next: (res) => {
        console.log('[select-service] response', res);
        if (isApiSuccess(res)) {
          this.context.setService(card.service);
          this.router.navigateByUrl('/stock/dashboard');
        } else {
          this.loadingServiceId = null;
          this.toastr.error(
            res.message || 'Impossible de sélectionner ce service.'
          );
        }
      },
      error: (err) => {
        this.loadingServiceId = null;
        console.error('[select-service] HTTP error', {
          status: err?.status,
          statusText: err?.statusText,
          url: err?.url,
          serverBody: err?.error,
          payloadSent: payload,
        });
        const status = err?.status;
        const serverMsg = err?.error?.message || err?.error?.error;
        const msg = serverMsg
          ? `[${status ?? 'erreur'}] ${serverMsg}`
          : status >= 500
            ? `Erreur serveur (${status}). Le backend a renvoyé une erreur — vérifiez les logs Laravel.`
            : status === 404
              ? `Endpoint introuvable (404). Vérifiez la route /stock-services/select-service côté back.`
              : status === 422
                ? `Payload invalide (422). service_id envoyé = ${card.service.id}`
                : err?.message || 'Impossible de sélectionner ce service.';
        this.toastr.error(msg, '', { timeOut: 6000, enableHtml: false });
      },
    });
  }

  goBack(): void {
    this.router.navigateByUrl('/apps');
  }

  openCreateForm(): void {
    if (!this.isSuperAdmin()) return;
    this.createLibelle.set('');
    this.createDescription.set('');
    this.showCreateForm.set(true);
  }

  cancelCreate(): void {
    if (this.creating()) return;
    this.showCreateForm.set(false);
    this.createLibelle.set('');
    this.createDescription.set('');
  }

  submitCreate(): void {
    if (!this.isSuperAdmin() || this.creating()) return;

    const libelle = this.createLibelle().trim();
    const description = this.createDescription().trim();

    if (!libelle) {
      this.toastr.error('Le libellé du service est requis.');
      return;
    }

    this.creating.set(true);
    this.stockService
      .createStockService({
        libelle,
        ...(description ? { description } : {}),
      })
      .subscribe({
        next: (res) => {
          this.creating.set(false);
          if (isApiSuccess(res)) {
            this.toastr.success(
              res.message || 'Service de stock créé avec succès.'
            );
            this.showCreateForm.set(false);
            this.createLibelle.set('');
            this.createDescription.set('');
            this.load();
          } else {
            this.toastr.error(
              res.message || 'Impossible de créer le service de stock.'
            );
          }
        },
        error: (err) => {
          this.creating.set(false);
          const status = err?.status;
          const serverMsg = err?.error?.message || err?.error?.error;
          const msg = serverMsg
            ? `[${status ?? 'erreur'}] ${serverMsg}`
            : err?.message || 'Impossible de créer le service de stock.';
          this.toastr.error(msg, '', { timeOut: 6000 });
        },
      });
  }

  openAffectations(card: ServiceCard, event: MouseEvent): void {
    event.stopPropagation();
    event.preventDefault();
    if (!this.isAdmin()) return;

    this.dialog.open(AffectationsDialogComponent, {
      width: '760px',
      maxWidth: '95vw',
      maxHeight: '92vh',
      panelClass: 'affectations-dialog-panel',
      autoFocus: false,
      data: { service: card.service, palette: card.palette },
    });
  }

  private detectAdmin(): boolean {
    try {
      const raw =
        localStorage.getItem('userData') || localStorage.getItem('user') || '';
      if (!raw) return false;
      const user = JSON.parse(raw);
      const role = (
        user?.role_user?.name ||
        user?.roleUser?.name ||
        user?.role ||
        ''
      )
        .toString()
        .toLowerCase();
      return (
        role.includes('admin') ||
        role.includes('super') ||
        role === 'administrateur'
      );
    } catch {
      return false;
    }
  }

  private detectSuperAdmin(): boolean {
    try {
      const raw =
        localStorage.getItem('userData') || localStorage.getItem('user') || '';
      if (!raw) return false;
      const user = JSON.parse(raw);
      const role = (
        user?.role_user?.name ||
        user?.roleUser?.name ||
        user?.role ||
        ''
      )
        .toString()
        .toLowerCase()
        .replace(/[\s_-]+/g, '');
      return role.includes('super');
    } catch {
      return false;
    }
  }

  private readUserStockServiceIds(): Set<number> {
    try {
      const raw =
        localStorage.getItem('userData') || localStorage.getItem('user') || '';
      if (!raw) return new Set();
      const user = JSON.parse(raw);
      const list = Array.isArray(user?.stock_services) ? user.stock_services : [];
      return new Set(
        list
          .map((a: any) => Number(a?.service_id ?? a?.service?.id))
          .filter((id: number) => Number.isFinite(id) && id > 0)
      );
    } catch {
      return new Set();
    }
  }
}
