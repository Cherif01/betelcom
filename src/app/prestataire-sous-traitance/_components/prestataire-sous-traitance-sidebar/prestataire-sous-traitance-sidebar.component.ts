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
  selector: 'app-prestataire-sous-traitance-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './prestataire-sous-traitance-sidebar.component.html',
  styleUrl: './prestataire-sous-traitance-sidebar.component.scss',
})
export class PrestataireSousTraitanceSidebarComponent {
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
      route: '/prestataire-sous-traitance/dashboard',
      color: '#F59E0B',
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
