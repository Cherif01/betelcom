import { Component, EventEmitter, Input, Output, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { Router, RouterModule } from '@angular/router';
import { PublicServiceService } from '../../services/public/public-service.service';
import { interval, Subscription } from 'rxjs';

interface StoredNotification {
  id: string;
  icon: string;
  title: string;
  message: string;
  time: string;
  color: string;
  timestamp: number;
  read: boolean;
}

@Component({
  selector: 'app-portail-navbar',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatMenuModule,
    MatButtonModule,
    MatBadgeModule,
    MatDividerModule,
    RouterModule,
  ],
  templateUrl: './portail-navbar.component.html',
  styleUrl: './portail-navbar.component.scss',
})
export class PortailNavbarComponent implements OnInit, OnDestroy {
  @Input() isSidebarOpen = true;
  @Output() toggleSidebar = new EventEmitter<void>();

  private readonly NOTIFICATIONS_KEY = 'portail_notifications';
  private refreshSubscription?: Subscription;

  userName = 'Utilisateur';
  userRole = 'Employé';
  userEmail = 'user@example.com';
  userService = 'Service';

  get userInitials(): string {
    if (!this.userName || this.userName === 'Utilisateur') return 'U';
    const names = this.userName.split(' ');
    if (names.length >= 2) {
      return (names[0].charAt(0) + names[1].charAt(0)).toUpperCase();
    }
    return names[0].charAt(0).toUpperCase();
  }

  notificationCount = 0;
  messageCount = 0;

  notifications: StoredNotification[] = [];
  demandesEnAttente: number = 0;

  constructor(private router: Router, private service: PublicServiceService) {}

  ngOnInit() {
    this.loadUserData();
    this.loadNotificationsFromStorage();
    this.loadUserDemandes();

    // Refresh notifications every 30 seconds
    this.refreshSubscription = interval(30000).subscribe(() => {
      this.loadNotificationsFromStorage();
    });
  }

  ngOnDestroy() {
    this.refreshSubscription?.unsubscribe();
  }

  loadUserData() {
    const userData = localStorage.getItem('userData');
    if (userData) {
      const user = JSON.parse(userData);
      this.userName = user.name || 'Utilisateur';
      this.userEmail = user.email || 'user@example.com';
      this.userRole = user.role || 'Employé';
    }
  }

  loadNotificationsFromStorage() {
    try {
      const stored = localStorage.getItem(this.NOTIFICATIONS_KEY);
      if (stored) {
        const allNotifications: StoredNotification[] = JSON.parse(stored);
        // Filter unread notifications
        this.notifications = allNotifications.filter(n => !n.read);
        this.notificationCount = this.notifications.length;
      }
    } catch (e) {
      console.error('Error loading notifications from storage:', e);
    }
  }

  // Static method to add notification from websocket (can be called from other components)
  static addNotification(notification: Partial<StoredNotification>) {
    try {
      const key = 'portail_notifications';
      const stored = localStorage.getItem(key);
      const notifications: StoredNotification[] = stored ? JSON.parse(stored) : [];

      const newNotification: StoredNotification = {
        id: notification.id || `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        icon: notification.icon || 'notifications',
        title: notification.title || 'Nouvelle notification',
        message: notification.message || '',
        time: notification.time || 'À l\'instant',
        color: notification.color || '#FF6B35',
        timestamp: Date.now(),
        read: false,
      };

      notifications.unshift(newNotification);

      // Keep only last 50 notifications
      const trimmed = notifications.slice(0, 50);
      localStorage.setItem(key, JSON.stringify(trimmed));

      // Dispatch event to notify navbar
      window.dispatchEvent(new CustomEvent('portail-notification-added'));
    } catch (e) {
      console.error('Error adding notification:', e);
    }
  }

  loadUserDemandes() {
    this.service.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        const user = res.data ?? {};
        this.userName = user.name || this.userName;
        this.userEmail = user.email || this.userEmail;
        this.userService = user.services?.[0]?.libelle || this.userService;

        this.demandesEnAttente = user.demandes?.length ?? 0;

        // Add demandes as notifications if not already in storage
        user.demandes?.forEach((d: any) => {
          const notifId = `demande_${d.id}`;
          const exists = this.notifications.some(n => n.id === notifId);
          if (!exists) {
            PortailNavbarComponent.addNotification({
              id: notifId,
              icon: 'assignment',
              title: `Demande ${d.reference ?? ''} en attente`,
              message: 'Une demande nécessite votre attention',
              time: 'En attente',
              color: '#FF9800',
            });
          }
        });

        this.loadNotificationsFromStorage();
      },
      error: () => {},
    });
  }

  markNotificationAsRead(notification: StoredNotification) {
    try {
      const stored = localStorage.getItem(this.NOTIFICATIONS_KEY);
      if (stored) {
        const allNotifications: StoredNotification[] = JSON.parse(stored);
        const index = allNotifications.findIndex(n => n.id === notification.id);
        if (index > -1) {
          allNotifications[index].read = true;
          localStorage.setItem(this.NOTIFICATIONS_KEY, JSON.stringify(allNotifications));
          this.loadNotificationsFromStorage();
        }
      }
    } catch (e) {
      console.error('Error marking notification as read:', e);
    }
  }

  markAllAsRead() {
    try {
      const stored = localStorage.getItem(this.NOTIFICATIONS_KEY);
      if (stored) {
        const allNotifications: StoredNotification[] = JSON.parse(stored);
        allNotifications.forEach(n => n.read = true);
        localStorage.setItem(this.NOTIFICATIONS_KEY, JSON.stringify(allNotifications));
        this.loadNotificationsFromStorage();
      }
    } catch (e) {
      console.error('Error marking all notifications as read:', e);
    }
  }

  clearNotification(notification: StoredNotification, event: Event) {
    event.stopPropagation();
    try {
      const stored = localStorage.getItem(this.NOTIFICATIONS_KEY);
      if (stored) {
        let allNotifications: StoredNotification[] = JSON.parse(stored);
        allNotifications = allNotifications.filter(n => n.id !== notification.id);
        localStorage.setItem(this.NOTIFICATIONS_KEY, JSON.stringify(allNotifications));
        this.loadNotificationsFromStorage();
      }
    } catch (e) {
      console.error('Error clearing notification:', e);
    }
  }

  onToggleSidebar() {
    this.toggleSidebar.emit();
  }

  goHome() {
    this.router.navigate(['/home']);
  }

  clearCache() {
    const token = localStorage.getItem('token'); // Conserver le token pour rester connecté
    localStorage.clear();
    sessionStorage.clear();
    if (token) {
      localStorage.setItem('token', token);
    }
    // Réinitialiser les données locales du composant
    this.notifications = [];
    this.notificationCount = 0;
    this.demandesEnAttente = 0;
    // Recharger les données utilisateur
    this.loadUserData();
    this.loadUserDemandes();
  }

  logout() {
    localStorage.clear(); // Vider tout le cache localStorage
    sessionStorage.clear(); // Vider tout le cache sessionStorage
    this.router.navigate(['/home']);
  }
}
