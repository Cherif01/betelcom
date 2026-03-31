import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ToastrService } from 'ngx-toastr';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { LinkUserComponent } from '../../_modal/link-user/link-user.component';

@Component({
  selector: 'app-affectation-service',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatTooltipModule],
  templateUrl: './affectation-service.component.html',
  styleUrl: './affectation-service.component.scss',
})
export class AffectationServiceComponent implements OnInit {
  dataSource = new MatTableDataSource<any>([]);
  filteredData: any[] = [];
  loading = true;

  // Filters
  filterService = '';
  uniqueServices: string[] = [];
  searchTerm = '';

  // Pagination
  currentPage = 1;
  pageSize = 10;

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.getAffectation();
  }

  getAffectation(): void {
    this.loading = true;
    this.service.getall('settings', 'user-services').subscribe({
      next: (response) => {
        this.dataSource.data = response.data || [];
        this.filteredData = [...this.dataSource.data];
        this.extractUniqueServices();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.toastr.error('Erreur lors du chargement des affectations');
      },
    });
  }

  extractUniqueServices(): void {
    const services = this.dataSource.data
      .map((item) => item.service?.libelle)
      .filter((service) => service);
    this.uniqueServices = [...new Set(services)];
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.searchTerm = filterValue;
    this.applyAllFilters();
  }

  applyServiceFilter(): void {
    this.applyAllFilters();
  }

  applyAllFilters(): void {
    let data = [...this.dataSource.data];

    // Filter by search term
    if (this.searchTerm) {
      data = data.filter(
        (item) =>
          item.user?.name?.toLowerCase().includes(this.searchTerm) ||
          item.user?.telephone?.toLowerCase().includes(this.searchTerm) ||
          item.service?.libelle?.toLowerCase().includes(this.searchTerm) ||
          item.service?.reference?.toLowerCase().includes(this.searchTerm)
      );
    }

    // Filter by service
    if (this.filterService) {
      data = data.filter((item) => item.service?.libelle === this.filterService);
    }

    this.filteredData = data;
    this.currentPage = 1;
  }

  clearFilters(): void {
    this.filterService = '';
    this.searchTerm = '';
    this.filteredData = [...this.dataSource.data];
    this.currentPage = 1;
  }

  // Stats
  getUniqueServicesCount(): number {
    const services = new Set(this.dataSource.data.map((item) => item.service?.id));
    return services.size;
  }

  getUniqueUsersCount(): number {
    const users = new Set(this.dataSource.data.map((item) => item.user?.id));
    return users.size;
  }

  // Pagination
  get paginatedData(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    return this.filteredData.slice(start, end);
  }

  get totalPages(): number {
    return Math.ceil(this.filteredData.length / this.pageSize) || 1;
  }

  get paginationStart(): number {
    return (this.currentPage - 1) * this.pageSize;
  }

  get paginationEnd(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredData.length);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  // Helpers
  getInitials(name: string | undefined): string {
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n.charAt(0).toUpperCase())
      .slice(0, 2)
      .join('');
  }

  // Actions
  addAffectation(): void {
    this.dialog
      .open(LinkUserComponent, {
        width: '450px',
        disableClose: true,
      })
      .afterClosed()
      .subscribe((result) => {
        if (result?.success) {
          this.getAffectation();
        }
      });
  }

  editAffectation(affectation: any): void {
    this.dialog
      .open(LinkUserComponent, {
        width: '450px',
        disableClose: true,
        data: { affectation },
      })
      .afterClosed()
      .subscribe((result) => {
        if (result?.success) {
          this.getAffectation();
        }
      });
  }

  deleteFunction(affectationId: number): void {
    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        data: {
          title: 'Suppression demandée!',
          message: 'Voulez-vous vraiment supprimer cette affectation ?',
          messageNo: 'Non',
          messageYes: 'Confirmer',
        },
      })
      .afterClosed()
      .subscribe((confirmed: boolean) => {
        if (confirmed) {
          this.service.delete('settings', 'user-services', affectationId).subscribe({
            next: (response: any) => {
              if (response.status === 1) {
                this.toastr.success(response.message, 'Succès');
              } else {
                this.toastr.info(response.message, 'Information');
              }
              this.getAffectation();
            },
            error: (err) => {
              this.toastr.error(err.error?.message || 'Erreur lors de la suppression');
            },
          });
        }
      });
  }
}
