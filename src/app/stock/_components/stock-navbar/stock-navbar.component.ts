import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { Router, RouterModule } from '@angular/router';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { StockCategory, StockCategoryService } from '../../_services/stock-category.service';

@Component({
  selector: 'app-stock-navbar',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatMenuModule,
    MatButtonModule,
    MatDividerModule,
    RouterModule,
  ],
  templateUrl: './stock-navbar.component.html',
  styleUrl: './stock-navbar.component.scss',
})
export class StockNavbarComponent {
  @Input() isSidebarOpen = true;
  @Input() selectedCategory: StockCategory | null = null;
  @Output() toggleSidebar = new EventEmitter<void>();

  userName = 'Utilisateur';
  userRole = 'Employé';
  userEmail = 'user@example.com';

  constructor(
    private router: Router,
    private service: PublicServiceService,
    private categoryService: StockCategoryService
  ) {
    this.loadUserData();
  }

  loadUserData() {
    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.userName = user.name || 'Utilisateur';
      this.userEmail = user.email || 'user@example.com';
      this.userRole = user.role || 'Employé';
    }

    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        const user = res.data ?? {};
        this.userName = user.name || this.userName;
        this.userEmail = user.email || this.userEmail;
      },
      error: () => {},
    });
  }

  onToggleSidebar() {
    this.toggleSidebar.emit();
  }

  logout() {
    localStorage.clear();
    sessionStorage.clear();
    this.router.navigate(['/home']);
  }

  changeCategory() {
    this.categoryService.clearSelection();
    this.router.navigate(['/stock/categories']);
  }
}
