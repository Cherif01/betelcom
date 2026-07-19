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
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { StockService } from '../../_services/stock.service';
import {
  StockService as StockServiceModel,
  StockServiceAffectation,
  StockServiceAffectationRole,
  User,
  isApiSuccess,
} from '../../_services/stock.models';
import {
  StockCategoryContextService,
  StockServicePalette,
} from '../../_services/stock-category-context.service';

export interface AffectationsDialogData {
  service: StockServiceModel;
  palette: StockServicePalette;
}

interface AffectationFormState {
  user_id: number | null;
  role: StockServiceAffectationRole;
}

@Component({
  selector: 'app-affectations-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDialogModule],
  templateUrl: './affectations.component.html',
  styleUrl: './affectations.component.scss',
})
export class AffectationsDialogComponent implements OnInit {
  private readonly api = inject(StockService);
  private readonly publicService = inject(PublicServiceService);
  private readonly toastr = inject(ToastrService);
  private readonly dialogRef = inject<MatDialogRef<AffectationsDialogComponent>>(
    MatDialogRef
  );

  readonly service: StockServiceModel;
  readonly palette: StockServicePalette;

  loading = signal(true);
  loadError = signal<string | null>(null);

  allAffectations = signal<StockServiceAffectation[]>([]);
  users = signal<User[]>([]);
  searchTerm = signal('');

  // Form state
  formOpen = signal(false);
  editingId = signal<number | null>(null);
  submitting = signal(false);
  form = signal<AffectationFormState>({ user_id: null, role: 'responsable' });

  // Per-row pending actions
  togglingId = signal<number | null>(null);
  deletingId = signal<number | null>(null);

  // CSS variables : palette du service ciblé
  @HostBinding('style.--af-primary') get primaryVar() { return this.palette.primary; }
  @HostBinding('style.--af-secondary') get secondaryVar() { return this.palette.secondary; }
  @HostBinding('style.--af-primary-rgb') get primaryRgbVar() { return this.palette.primaryRgb; }
  @HostBinding('style.--af-gradient') get gradientVar() { return this.palette.gradient; }

  constructor(@Inject(MAT_DIALOG_DATA) data: AffectationsDialogData) {
    this.service = data.service;
    this.palette = data.palette;
  }

  ngOnInit(): void {
    this.loadAll();
  }

  // ------- Lecture seule des affectations du service courant -------
  readonly affectations = computed<StockServiceAffectation[]>(() => {
    const list = this.allAffectations().filter(
      (a) => a.service?.id === this.service.id
    );
    const term = this.searchTerm().trim().toLowerCase();
    if (!term) return list;
    return list.filter((a) => {
      const u = a.user;
      return (
        (u?.name || '').toLowerCase().includes(term) ||
        (u?.email || '').toLowerCase().includes(term) ||
        (a.role || '').toLowerCase().includes(term)
      );
    });
  });

  readonly totalAffectations = computed(
    () => this.allAffectations().filter((a) => a.service?.id === this.service.id).length
  );
  readonly activeAffectations = computed(
    () => this.allAffectations()
      .filter((a) => a.service?.id === this.service.id && a.status).length
  );

  // IDs déjà affectés à CE service (pour empêcher de les resélectionner)
  readonly affectedUserIds = computed<Set<number>>(() => {
    const ids = this.allAffectations()
      .filter((a) => a.service?.id === this.service.id)
      .map((a) => a.user?.id)
      .filter((id): id is number => typeof id === 'number');
    return new Set(ids);
  });

  // Utilisateurs disponibles pour une nouvelle affectation
  readonly availableUsers = computed<User[]>(() => {
    const taken = this.affectedUserIds();
    const editing = this.editingId();
    const editingUserId = editing
      ? this.allAffectations().find((a) => a.id === editing)?.user?.id
      : null;
    return this.users().filter((u) => !taken.has(u.id) || u.id === editingUserId);
  });

  // ------- Chargement -------
  loadAll(): void {
    this.loading.set(true);
    this.loadError.set(null);

    let pending = 2;
    const done = () => {
      pending--;
      if (pending === 0) this.loading.set(false);
    };

    this.api.getStockServiceAffectations().subscribe({
      next: (res) => {
        if (isApiSuccess(res) && res.data) {
          this.allAffectations.set(res.data);
        } else {
          this.allAffectations.set([]);
        }
        done();
      },
      error: (err) => {
        this.loadError.set(
          err?.error?.message || 'Impossible de charger les affectations.'
        );
        done();
      },
    });

    this.publicService.getall('settings', 'users').subscribe({
      next: (res: any) => {
        const data: User[] = Array.isArray(res?.data) ? res.data : [];
        this.users.set(data);
        done();
      },
      error: () => {
        this.users.set([]);
        done();
      },
    });
  }

  // ------- Form -------
  openCreateForm(): void {
    this.editingId.set(null);
    this.form.set({ user_id: null, role: 'responsable' });
    this.formOpen.set(true);
  }

  openEditForm(a: StockServiceAffectation): void {
    this.editingId.set(a.id);
    this.form.set({ user_id: a.user?.id ?? null, role: a.role });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
    this.submitting.set(false);
  }

  updateForm<K extends keyof AffectationFormState>(
    key: K,
    value: AffectationFormState[K]
  ): void {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  submitForm(): void {
    const f = this.form();
    if (!f.user_id) {
      this.toastr.warning('Sélectionnez un utilisateur.');
      return;
    }

    const payload = {
      service_id: this.service.id,
      user_id: f.user_id,
      role: f.role,
    };

    this.submitting.set(true);
    const editing = this.editingId();
    const obs = editing
      ? this.api.updateStockServiceAffectation(editing, payload)
      : this.api.createStockServiceAffectation(payload);

    obs.subscribe({
      next: (res) => {
        this.submitting.set(false);
        if (isApiSuccess(res)) {
          this.toastr.success(
            editing
              ? 'Affectation modifiée avec succès'
              : 'Affectation créée avec succès'
          );
          this.closeForm();
          this.loadAll();
        } else {
          this.toastr.error(res.message || 'Échec de l\'opération.');
        }
      },
      error: (err) => {
        this.submitting.set(false);
        const msg =
          err?.error?.message ||
          err?.message ||
          'Une erreur est survenue lors de l\'enregistrement.';
        this.toastr.error(msg);
      },
    });
  }

  // ------- Actions par ligne -------
  toggleStatus(a: StockServiceAffectation): void {
    if (this.togglingId()) return;
    this.togglingId.set(a.id);
    this.api.switchStockServiceAffectationStatus(a.id).subscribe({
      next: (res) => {
        this.togglingId.set(null);
        if (isApiSuccess(res)) {
          this.toastr.success(
            a.status ? 'Affectation désactivée' : 'Affectation activée'
          );
          this.loadAll();
        } else {
          this.toastr.error(res.message || 'Action impossible.');
        }
      },
      error: (err) => {
        this.togglingId.set(null);
        this.toastr.error(
          err?.error?.message || 'Erreur lors du changement de statut.'
        );
      },
    });
  }

  remove(a: StockServiceAffectation): void {
    const ok = confirm(
      `Supprimer l'affectation de "${a.user?.name}" sur "${this.service.libelle}" ?`
    );
    if (!ok) return;

    this.deletingId.set(a.id);
    this.api.deleteStockServiceAffectation(a.id).subscribe({
      next: (res) => {
        this.deletingId.set(null);
        if (isApiSuccess(res)) {
          this.toastr.success('Affectation supprimée.');
          this.loadAll();
        } else {
          this.toastr.error(res.message || 'Suppression impossible.');
        }
      },
      error: (err) => {
        this.deletingId.set(null);
        this.toastr.error(
          err?.error?.message || 'Erreur lors de la suppression.'
        );
      },
    });
  }

  onSearch(value: string): void {
    this.searchTerm.set(value);
  }

  getInitials(user: User | null | undefined): string {
    if (!user) return '?';
    const name = (user.name || '').trim();
    if (!name) return user.email?.[0]?.toUpperCase() || '?';
    const parts = name.split(/\s+/);
    if (parts.length === 1) return parts[0][0]?.toUpperCase() || '?';
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  getAvatarColor(user: User | null | undefined): string {
    if (!user) return '#94a3b8';
    const name = user.name || user.email || '';
    const palette = [
      '#4F46E5', '#2563EB', '#059669', '#D97706',
      '#E11D48', '#7C3AED', '#0891B2', '#475569',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return palette[Math.abs(hash) % palette.length];
  }

  close(): void {
    this.dialogRef.close();
  }
}
