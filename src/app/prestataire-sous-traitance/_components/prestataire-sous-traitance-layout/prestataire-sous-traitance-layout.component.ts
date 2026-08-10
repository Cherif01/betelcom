import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { PrestataireSousTraitanceNavbarComponent } from '../prestataire-sous-traitance-navbar/prestataire-sous-traitance-navbar.component';
import { PrestataireSousTraitanceSidebarComponent } from '../prestataire-sous-traitance-sidebar/prestataire-sous-traitance-sidebar.component';

@Component({
  selector: 'app-prestataire-sous-traitance-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    PrestataireSousTraitanceNavbarComponent,
    PrestataireSousTraitanceSidebarComponent,
  ],
  templateUrl: './prestataire-sous-traitance-layout.component.html',
  styleUrl: './prestataire-sous-traitance-layout.component.scss',
})
export class PrestataireSousTraitanceLayoutComponent implements OnInit {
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
