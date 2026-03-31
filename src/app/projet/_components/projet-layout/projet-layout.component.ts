import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { ProjetNavbarComponent } from '../projet-navbar/projet-navbar.component';
import { ProjetSidebarComponent } from '../projet-sidebar/projet-sidebar.component';
import { FilialeService, Filiale } from '../../_services/filiale.service';

@Component({
  selector: 'app-projet-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ProjetNavbarComponent,
    ProjetSidebarComponent,
  ],
  templateUrl: './projet-layout.component.html',
  styleUrl: './projet-layout.component.scss',
})
export class ProjetLayoutComponent implements OnInit, OnDestroy {
  sidebarOpen = true;
  isMobile = false;
  isFilialePage = false;
  selectedFiliale: Filiale | null = null;

  private initialLoad = true;
  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private filialeService: FilialeService
  ) {}

  ngOnInit(): void {
    this.checkScreenSize();
    this.initialLoad = false;

    // Subscribe to filiale changes
    this.filialeService.selectedFiliale$
      .pipe(takeUntil(this.destroy$))
      .subscribe((filiale) => {
        this.selectedFiliale = filiale;
      });

    // Check current route
    this.checkRoute(this.router.url);

    // Listen to route changes
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: any) => {
        this.checkRoute(event.urlAfterRedirects || event.url);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private checkRoute(url: string): void {
    this.isFilialePage = url.includes('/projet/filiales');

    // Redirect to filiales if no filiale selected and not on filiales page
    if (!this.isFilialePage && !this.selectedFiliale) {
      this.router.navigate(['/projet/filiales']);
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    const wasMobile = this.isMobile;
    this.isMobile = window.innerWidth < 1024;

    if (wasMobile !== this.isMobile && this.initialLoad === false) {
      if (!this.isMobile) {
        this.sidebarOpen = true;
      }
    }
  }

  checkScreenSize(): void {
    this.isMobile = window.innerWidth < 1024;
    if (this.isMobile) {
      this.sidebarOpen = false;
    } else {
      this.sidebarOpen = true;
    }
  }

  toggleSidebar(): void {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar(): void {
    this.sidebarOpen = false;
  }
}
