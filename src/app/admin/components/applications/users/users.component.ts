import { AfterViewInit, Component, ViewChild, OnInit, HostListener } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { AffectationAccessComponent } from '../../../_dialogs/affectation-access/affectation-access.component';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AddUserComponent } from '../../../_dialogs/add-user/add-user.component';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';
import { ViewUserInfoComponent } from '../../../_dialogs/view-user-info/view-user-info.component';
import { AccessDeniedComponent } from '../../../../shared/dialogs/access-denied/access-denied.component';

export interface Utilisateur {
  id: number;
  image: string;
  name: string;
  email: string;
  role: string;
  telephone: string;
  adresse: string;
  status: number;
  created_at: string;
}

@Component({
  selector: 'app-users',
  imports: [SHARED_IMPORTS],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent implements OnInit, AfterViewInit {
  // Colonnes affichées - adaptées selon la taille d'écran
  displayedColumns: string[] = ['nom', 'email', 'role', 'telephone', 'status', 'actions'];
  mobileColumns: string[] = ['nom', 'status', 'actions'];

  // DataSource
  dataSource = new MatTableDataSource<any>([]);

  // Paginator & Sort avec setters
  private _paginator!: MatPaginator;
  private _sort!: MatSort;

  @ViewChild(MatPaginator) set paginator(paginator: MatPaginator) {
    this._paginator = paginator;
    if (paginator) {
      this.dataSource.paginator = paginator;
    }
  }

  @ViewChild(MatSort) set sort(sort: MatSort) {
    this._sort = sort;
    if (sort) {
      this.dataSource.sort = sort;
    }
  }

  // Loader
  loading = false;

  // View mode
  viewMode: 'table' | 'cards' = 'table';

  // Stats
  totalUsers = 0;
  activeUsers = 0;
  adminUsers = 0;

  // Mobile & Responsive
  isMobile = false;
  showMobileMenu = false;

  // User role management
  currentUserRole = '';
  isSuperAdmin = false;

  constructor(
    private api: PublicServiceService,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.checkScreenSize();
  }

  @HostListener('window:resize', ['$event'])
  onResize() {
    this.checkScreenSize();
  }

  checkScreenSize(): void {
    this.isMobile = window.innerWidth < 768;
    // Sur mobile, afficher en mode cards par défaut
    if (this.isMobile && this.viewMode === 'table') {
      this.viewMode = 'cards';
    }
  }

  ngOnInit(): void {
    this.loadCurrentUser();
    this.loadUsers();
  }

  ngAfterViewInit(): void {
    // Les setters gèrent l'assignation automatiquement
  }

  // Charger l'utilisateur connecté pour vérifier son rôle
  loadCurrentUser(): void {
    this.api.getall('auth', 'users/auth').subscribe({
      next: (res: any) => {
        const user = res.data || {};
        this.currentUserRole = user.role?.toLowerCase() || '';
        this.isSuperAdmin = this.currentUserRole.includes('super') || this.currentUserRole === 'super_admin';
      },
      error: () => {
        this.isSuperAdmin = false;
      },
    });
  }

  // Vérifier si l'utilisateur peut modifier/supprimer
  canEditOrDelete(): boolean {
    return this.isSuperAdmin;
  }

  // Afficher le dialog d'accès refusé
  showAccessDenied(action: string): void {
    this.dialog.open(AccessDeniedComponent, {
      width: '400px',
      maxWidth: '95vw',
      data: {
        message: `Vos accès ne vous permettent pas de ${action}. Seul un Super Administrateur peut effectuer cette opération.`,
      },
    });
  }

  // Charger les utilisateurs
  loadUsers(): void {
    this.loading = true;
    this.api.getall('settings', 'users').subscribe({
      next: (res) => {
        const users = res.data || [];
        this.dataSource.data = users;
        this.calculateStats(users);
      },
      error: (err) => {
        console.error(err);
        this.toastr.error('Erreur de chargement des utilisateurs', 'Erreur');
      },
      complete: () => (this.loading = false),
    });
  }

  // Get columns based on screen size
  getDisplayedColumns(): string[] {
    return this.isMobile ? this.mobileColumns : this.displayedColumns;
  }

  // Calculer les statistiques
  calculateStats(users: any[]): void {
    this.totalUsers = users.length;
    this.activeUsers = users.filter((u) => u.status === 1 || u.status === 'actif').length;
    this.adminUsers = users.filter((u) =>
      u.role?.toLowerCase().includes('admin') || u.role?.toLowerCase().includes('super')
    ).length;
  }

  // Toggle view mode
  toggleView(mode: 'table' | 'cards'): void {
    this.viewMode = mode;
  }

  // Get initials from name
  getInitials(name: string): string {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  // Get role class
  getRoleClass(role: string): string {
    const r = role?.toLowerCase() || '';
    if (r.includes('admin') || r.includes('super')) return 'role-admin';
    if (r.includes('manager') || r.includes('rh')) return 'role-manager';
    return 'role-user';
  }

  // Get status class
  getStatusClass(status: string | number): string {
    if (status === 1 || status === 'actif' || status === 'active') return 'status-active';
    return 'status-inactive';
  }

  // Get status label
  getStatusLabel(status: string | number): string {
    if (status === 1 || status === 'actif' || status === 'active') return 'Actif';
    return 'Inactif';
  }

  // Voir le profil utilisateur
  viewUser(user: any): void {
    this.dialog
      .open(ViewUserInfoComponent, {
        width: '700px',
        maxWidth: '95vw',
        maxHeight: '90vh',
        panelClass: 'user-info-dialog-container',
        data: { user },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result?.action === 'edit') {
          this.editUser(result.user);
        } else if (result?.action === 'access') {
          this.manageAccess(result.user);
        }
      });
  }

  // Gérer les accès
  manageAccess(user: any): void {
    if (!this.canEditOrDelete()) {
      this.showAccessDenied('gérer les accès des utilisateurs');
      return;
    }

    this.dialog
      .open(AffectationAccessComponent, {
        width: '700px',
        maxWidth: '95vw',
        maxHeight: '90vh',
        data: { user },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.toastr.success('Accès mis à jour avec succès', 'Succès');
          this.loadUsers();
        }
      });
  }

  // Filtre de recherche
  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }
  openAddUser(): void {
    this.dialog
      .open(AddUserComponent, {
        width: '580px',
        maxWidth: '95vw',
        panelClass: 'custom-dialog-container',
      })
      .afterClosed()
      .subscribe((res) => {
        if (!res) return; // ⚡ si l’utilisateur annule

        this.api.create('auth', 'signup', res).subscribe({
          next: (response) => {
            this.toastr.success('✅ Utilisateur ajouté avec succès', 'Succès');
            console.log('Formdata : ', response.message);
            this.loadUsers(); // ⚡ recharge la liste
          },
          error: (err) => {
            console.error(err);
            this.toastr.error('❌ Échec lors de l’ajout', 'Erreur');
          },
        });
      });
  }

  // Modifier un utilisateur
  editUser(user: any): void {
    if (!this.canEditOrDelete()) {
      this.showAccessDenied('modifier un utilisateur');
      return;
    }

    this.dialog
      .open(AddUserComponent, {
        width: '580px',
        maxWidth: '95vw',
        panelClass: 'custom-dialog-container',
        data: { user, mode: 'edit' },
      })
      .afterClosed()
      .subscribe((res) => {
        if (!res) return;

        this.api.updateWithFormData('settings', 'users', user.id, res).subscribe({
          next: () => {
            this.toastr.success('Utilisateur modifié avec succès', 'Succès');
            this.loadUsers();
          },
          error: (err) => {
            console.error(err);
            this.toastr.error('Échec de la modification', 'Erreur');
          },
        });
      });
  }

  // Supprimer un utilisateur
  deleteUser(user: any): void {
    if (!this.canEditOrDelete()) {
      this.showAccessDenied('supprimer un utilisateur');
      return;
    }

    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        maxWidth: '95vw',
        data: {
          title: 'Suppression demandée!',
          message: 'Voulez-vous vraiment supprimer cet élément ?',
          messageNo: 'Annuler',
          messageYes: 'Confirmer',
        },
      })
      .afterClosed()
      .subscribe((data: any) => {
        if (data) {
          this.api.delete('settings', 'users', user).subscribe({
            next: (response: any) => {
              if (response.status === 1)
                this.toastr.success(response.message, 'Succès');
              else this.toastr.info(response.message, 'Information!');
              this.loadUsers();
            },
            error: (err: any) => {
              console.error('Error : ', err);
              this.toastr.error(err.error.message);
            },
          });
        }
      });
  }

  // Toggle mobile menu
  toggleMobileMenu(): void {
    this.showMobileMenu = !this.showMobileMenu;
  }
}
