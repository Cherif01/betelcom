import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { PortailNavbarComponent } from '../../portail/portail-navbar/portail-navbar.component';
import { PortailSidebarComponent } from '../../portail/portail-sidebar/portail-sidebar.component';
import { PortailFooterComponent } from '../../portail/portail-footer/portail-footer.component';
import { MobileBottomNavComponent } from '../../portail/mobile-bottom-nav/mobile-bottom-nav.component';
import { FloatingNotificationComponent } from '../../../portail/_components/floating-notification/floating-notification.component';

@Component({
  selector: 'app-blank',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    PortailNavbarComponent,
    PortailSidebarComponent,
    PortailFooterComponent,
    MobileBottomNavComponent,
    FloatingNotificationComponent,
  ],
  templateUrl: './blank.component.html',
  styleUrl: './blank.component.scss',
})
export class BlankComponent implements OnInit {
  sidebarOpen = true;
  isMobile = false;
  private initialLoad = true;

  ngOnInit() {
    this.checkScreenSize();
    this.initialLoad = false;
  }

  @HostListener('window:resize')
  onResize() {
    const wasMobile = this.isMobile;
    this.isMobile = window.innerWidth < 1024;

    // Ne pas changer l'état du sidebar si l'utilisateur l'a manuellement toggle
    if (wasMobile !== this.isMobile && this.initialLoad === false) {
      // Quand on passe de mobile à desktop, ouvrir le sidebar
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
