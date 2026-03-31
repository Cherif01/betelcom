import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDialog } from '@angular/material/dialog';
import { filter, Subject, takeUntil } from 'rxjs';
import { StartAchatComponent } from '../../../portail/_modal/start-achat/start-achat.component';
import { TypeSelectionDialogComponent } from '../../../portail/_modal/type-selection-dialog/type-selection-dialog.component';

interface NavItem {
  icon: string;
  label: string;
  route: string;
  badge?: number;
  exact?: boolean;
}

@Component({
  selector: 'app-mobile-bottom-nav',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, MatBadgeModule],
  templateUrl: './mobile-bottom-nav.component.html',
  styleUrl: './mobile-bottom-nav.component.scss',
})
export class MobileBottomNavComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  currentRoute = '';

  navItems: NavItem[] = [
    {
      icon: 'dashboard',
      label: 'Accueil',
      route: '/portail-admin/dashboard',
      exact: true,
    },
    {
      icon: 'shopping_cart',
      label: 'Demandes',
      route: '/portail-admin/achat-process',
    },
    {
      icon: 'payments',
      label: 'Paiements',
      route: '/portail-admin/paiement-process',
    },
    {
      icon: 'history',
      label: 'Historique',
      route: '/portail-admin/historique',
    },
  ];

  constructor(private router: Router, private dialog: MatDialog) {}

  ngOnInit(): void {
    this.currentRoute = this.router.url;

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: NavigationEnd) => {
        this.currentRoute = event.urlAfterRedirects;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  isActive(item: NavItem): boolean {
    if (item.exact) {
      return this.currentRoute === item.route;
    }
    return this.currentRoute.startsWith(item.route);
  }

  navigate(item: NavItem): void {
    this.router.navigate([item.route]);
  }

  openNewDemande(): void {
    // First open type selection dialog
    const typeDialog = this.dialog.open(TypeSelectionDialogComponent, {
      width: '100%',
      maxWidth: '420px',
      panelClass: ['type-selection-dialog', 'no-overlay-dialog'],
      backdropClass: 'dark-backdrop',
      disableClose: false,
    });

    typeDialog.afterClosed().subscribe((result) => {
      if (result?.type) {
        // Open StartAchatComponent with selected type
        this.dialog.open(StartAchatComponent, {
          width: '100%',
          maxWidth: '600px',
          panelClass: 'mobile-dialog',
          disableClose: true,
          data: {
            mode: 'create',
            type: result.type,
          },
        });
      }
    });
  }

  openMessaging(): void {
    this.router.navigate(['/portail-admin/messagerie']);
  }
}
