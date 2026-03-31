import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { StockNavbarComponent } from '../stock-navbar/stock-navbar.component';
import { StockSidebarComponent } from '../stock-sidebar/stock-sidebar.component';
import { StockCategoryService, StockCategory } from '../../_services/stock-category.service';
import { Subscription, filter } from 'rxjs';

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
export class StockLayoutComponent implements OnInit, OnDestroy {
  sidebarOpen = true;
  isMobile = false;
  isCategoriesPage = false;
  selectedCategory: StockCategory | null = null;
  private initialLoad = true;
  private subscriptions: Subscription[] = [];

  constructor(
    private router: Router,
    private categoryService: StockCategoryService
  ) {}

  ngOnInit() {
    this.checkScreenSize();
    this.initialLoad = false;

    // Subscribe to category changes
    this.subscriptions.push(
      this.categoryService.selectedCategory$.subscribe(category => {
        this.selectedCategory = category;
      })
    );

    // Check current route
    this.checkRoute(this.router.url);

    // Subscribe to route changes
    this.subscriptions.push(
      this.router.events
        .pipe(filter(event => event instanceof NavigationEnd))
        .subscribe((event: NavigationEnd) => {
          this.checkRoute(event.urlAfterRedirects);
        })
    );
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  private checkRoute(url: string): void {
    this.isCategoriesPage = url.includes('/stock/categories');

    // Redirect to categories page if no category is selected and not on categories page
    if (!this.isCategoriesPage && !this.selectedCategory) {
      this.router.navigate(['/stock/categories']);
    }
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
}
