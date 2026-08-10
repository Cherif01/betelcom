import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

interface MenuItem {
  icon: string;
  label: string;
  route: string;
  color: string;
  exact?: boolean;
}

@Component({
  selector: 'app-maintenance-sites-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './maintenance-sites-sidebar.component.html',
  styleUrl: './maintenance-sites-sidebar.component.scss',
})
export class MaintenanceSitesSidebarComponent {
  @Input() isOpen = true;
  @Output() closeSidebarEvent = new EventEmitter<void>();

  isMobile = false;

  constructor() {
    this.checkScreenSize();
  }

  mainMenu: MenuItem[] = [
    {
      icon: 'dashboard',
      label: 'Tableau de bord',
      route: '/maintenance-sites/dashboard',
      color: '#0EA5E9',
      exact: true,
    },
  ];

  @HostListener('window:resize')
  onResize() {
    this.checkScreenSize();
  }

  checkScreenSize() {
    this.isMobile = window.innerWidth < 1024;
  }

  onItemClick() {
    if (this.isMobile) this.closeSidebarEvent.emit();
  }
}
