import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MaintenanceSitesNavbarComponent } from '../maintenance-sites-navbar/maintenance-sites-navbar.component';
import { MaintenanceSitesSidebarComponent } from '../maintenance-sites-sidebar/maintenance-sites-sidebar.component';

@Component({
  selector: 'app-maintenance-sites-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MaintenanceSitesNavbarComponent,
    MaintenanceSitesSidebarComponent,
  ],
  templateUrl: './maintenance-sites-layout.component.html',
  styleUrl: './maintenance-sites-layout.component.scss',
})
export class MaintenanceSitesLayoutComponent implements OnInit {
  sidebarOpen = true;
  isMobile = false;

  ngOnInit(): void {
    this.checkScreenSize();
  }

  @HostListener('window:resize')
  onResize() {
    this.checkScreenSize();
  }

  checkScreenSize() {
    this.isMobile = window.innerWidth < 1024;
    this.sidebarOpen = !this.isMobile;
  }

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar() {
    this.sidebarOpen = false;
  }
}
