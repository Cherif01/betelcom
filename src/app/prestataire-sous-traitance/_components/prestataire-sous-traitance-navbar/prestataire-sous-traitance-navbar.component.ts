import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-prestataire-sous-traitance-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatMenuModule, MatDividerModule],
  templateUrl: './prestataire-sous-traitance-navbar.component.html',
  styleUrl: './prestataire-sous-traitance-navbar.component.scss',
})
export class PrestataireSousTraitanceNavbarComponent {
  @Input() isSidebarOpen = true;
  @Output() toggleSidebar = new EventEmitter<void>();

  userName = 'Utilisateur';
  userEmail = '';

  constructor(private router: Router) {
    const raw = localStorage.getItem('user');
    if (raw) {
      try {
        const u = JSON.parse(raw);
        this.userName = u?.name || this.userName;
        this.userEmail = u?.email || '';
      } catch {}
    }
  }

  onToggleSidebar() {
    this.toggleSidebar.emit();
  }

  goToApps() {
    this.router.navigateByUrl('/apps');
  }

  logout() {
    localStorage.clear();
    sessionStorage.clear();
    this.router.navigateByUrl('/home');
  }
}
