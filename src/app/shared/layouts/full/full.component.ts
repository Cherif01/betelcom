import { CommonModule } from '@angular/common';
import { Component, HostListener } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '../../navbar/navbar.component';
import { SidebarComponent } from '../../sidebar/sidebar.component';

@Component({
  selector: 'app-full',
  standalone: true,
  imports: [CommonModule, RouterOutlet, NavbarComponent, SidebarComponent],
  templateUrl: './full.component.html',
  styleUrls: ['./full.component.scss'],
})
export class FullComponent {
  canShowMenu = true;
  sidebarCollapsed = false;
  mobileSidebarOpen = false;

  get isMobile(): boolean {
    return typeof window !== 'undefined' && window.innerWidth <= 992;
  }

  toggleSidebar() {
    if (this.isMobile) {
      this.mobileSidebarOpen = !this.mobileSidebarOpen;
    } else {
      this.sidebarCollapsed = !this.sidebarCollapsed;
    }
  }

  closeMobileSidebar() {
    this.mobileSidebarOpen = false;
  }

  @HostListener('window:resize')
  onResize() {
    if (!this.isMobile && this.mobileSidebarOpen) {
      this.mobileSidebarOpen = false;
    }
  }
}
