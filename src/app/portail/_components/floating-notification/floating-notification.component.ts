import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { trigger, transition, style, animate } from '@angular/animations';
import {
  NotificationRealtimeService,
  NotificationToast,
} from '../../_service/NotificationRealtime/notification-realtime.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-floating-notification',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="floating-notifications-container">
      <div
        *ngFor="let notif of visibleNotifications; trackBy: trackByNotif"
        class="notification-toast"
        [@slideIn]
        (click)="onNotificationClick(notif)"
        (mouseenter)="pauseAutoRemove(notif)"
        (mouseleave)="resumeAutoRemove(notif)">

        <!-- Icône gauche -->
        <div class="notif-icon">
          <mat-icon>notifications_active</mat-icon>
          <div class="pulse-ring"></div>
        </div>

        <!-- Contenu -->
        <div class="notif-content">
          <div class="notif-header">
            <span class="notif-reference">{{ notif.event.reference }}</span>
            <span class="notif-time">{{ formatTime(notif.timestamp) }}</span>
          </div>
          <p class="notif-message">{{ notif.message }}</p>
          <div class="notif-sender" *ngIf="getLastEvolution(notif)?.user?.name">
            <mat-icon>person</mat-icon>
            <span>{{ getLastEvolution(notif)?.user?.name }}</span>
            <span class="from-service" *ngIf="getLastEvolution(notif)?.service?.libelle">
              • {{ getLastEvolution(notif)?.service?.libelle }}
            </span>
          </div>
          <div class="notif-meta">
            <span class="notif-type">{{ notif.event.type_demande }}</span>
          </div>
        </div>

        <!-- Bouton fermer -->
        <button class="notif-close" (click)="dismissNotification($event, notif)">
          <mat-icon>close</mat-icon>
        </button>

        <!-- Barre de progression -->
        <div class="progress-bar" [style.animation-duration]="DISPLAY_DURATION + 'ms'"></div>
      </div>
    </div>
  `,
  styles: [`
    .floating-notifications-container {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 9999;
      display: flex;
      flex-direction: column-reverse;
      gap: 12px;
      pointer-events: none;
      max-height: calc(100vh - 100px);
      overflow: hidden;

      @media (max-width: 480px) {
        bottom: 16px;
        right: 16px;
        left: 16px;
      }
    }

    .notification-toast {
      display: flex;
      align-items: flex-start;
      gap: 14px;
      padding: 16px 18px;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      border-radius: 16px;
      box-shadow:
        0 10px 40px rgba(0, 0, 0, 0.3),
        0 0 0 1px rgba(255, 255, 255, 0.05);
      cursor: pointer;
      pointer-events: auto;
      min-width: 340px;
      max-width: 420px;
      position: relative;
      overflow: hidden;
      backdrop-filter: blur(20px);
      transition: transform 0.2s ease, box-shadow 0.2s ease;

      @media (max-width: 480px) {
        min-width: auto;
        max-width: 100%;
      }

      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 4px;
        height: 100%;
        background: linear-gradient(180deg, #25d366 0%, #128c7e 100%);
      }

      &:hover {
        transform: translateX(-4px) scale(1.02);
        box-shadow:
          0 14px 50px rgba(0, 0, 0, 0.35),
          0 0 0 1px rgba(255, 255, 255, 0.1);
      }

      &:active {
        transform: scale(0.98);
      }
    }

    .notif-icon {
      position: relative;
      width: 48px;
      height: 48px;
      background: linear-gradient(135deg, #25d366 0%, #128c7e 100%);
      border-radius: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;

      mat-icon {
        color: white;
        font-size: 26px;
        width: 26px;
        height: 26px;
        animation: bellShake 0.5s ease-in-out;
      }

      .pulse-ring {
        position: absolute;
        inset: -4px;
        border: 2px solid #25d366;
        border-radius: 18px;
        animation: pulseRing 1.5s ease-out infinite;
      }
    }

    @keyframes bellShake {
      0%, 100% { transform: rotate(0); }
      15% { transform: rotate(15deg); }
      30% { transform: rotate(-15deg); }
      45% { transform: rotate(10deg); }
      60% { transform: rotate(-10deg); }
      75% { transform: rotate(5deg); }
    }

    @keyframes pulseRing {
      0% {
        transform: scale(1);
        opacity: 1;
      }
      100% {
        transform: scale(1.3);
        opacity: 0;
      }
    }

    .notif-content {
      flex: 1;
      min-width: 0;

      .notif-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 6px;

        .notif-reference {
          font-size: 14px;
          font-weight: 700;
          color: #25d366;
          letter-spacing: 0.5px;
        }

        .notif-time {
          font-size: 11px;
          color: rgba(255, 255, 255, 0.5);
        }
      }

      .notif-message {
        font-size: 14px;
        color: rgba(255, 255, 255, 0.9);
        margin: 0 0 6px;
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .notif-sender {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: rgba(255, 255, 255, 0.7);
        margin-bottom: 8px;

        mat-icon {
          font-size: 14px;
          width: 14px;
          height: 14px;
          color: #25d366;
        }

        .from-service {
          color: rgba(255, 255, 255, 0.5);
        }
      }

      .notif-meta {
        display: flex;
        gap: 12px;
        align-items: center;

        .notif-type {
          font-size: 11px;
          color: rgba(255, 255, 255, 0.6);
          background: rgba(255, 255, 255, 0.1);
          padding: 3px 10px;
          border-radius: 20px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

      }
    }

    .notif-close {
      position: absolute;
      top: 8px;
      right: 8px;
      width: 28px;
      height: 28px;
      border: none;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0;
      transition: all 0.2s ease;

      mat-icon {
        color: rgba(255, 255, 255, 0.7);
        font-size: 18px;
        width: 18px;
        height: 18px;
      }

      &:hover {
        background: rgba(255, 255, 255, 0.2);
        mat-icon {
          color: white;
        }
      }
    }

    .notification-toast:hover .notif-close {
      opacity: 1;
    }

    .progress-bar {
      position: absolute;
      bottom: 0;
      left: 0;
      height: 3px;
      background: linear-gradient(90deg, #25d366, #128c7e);
      animation: progressShrink linear forwards;
      border-radius: 0 0 0 16px;
    }

    @keyframes progressShrink {
      from { width: 100%; }
      to { width: 0%; }
    }
  `],
  animations: [
    trigger('slideIn', [
      transition(':enter', [
        style({
          transform: 'translateX(100%) scale(0.8)',
          opacity: 0,
        }),
        animate(
          '400ms cubic-bezier(0.34, 1.56, 0.64, 1)',
          style({
            transform: 'translateX(0) scale(1)',
            opacity: 1,
          })
        ),
      ]),
      transition(':leave', [
        animate(
          '300ms cubic-bezier(0.4, 0, 0.2, 1)',
          style({
            transform: 'translateX(100%) scale(0.8)',
            opacity: 0,
          })
        ),
      ]),
    ]),
  ],
})
export class FloatingNotificationComponent implements OnInit, OnDestroy {
  private notificationService = inject(NotificationRealtimeService);
  private router = inject(Router);
  private subscription: Subscription | null = null;

  readonly DISPLAY_DURATION = 8000; // 8 secondes
  readonly MAX_VISIBLE = 4;

  visibleNotifications: NotificationToast[] = [];
  private autoRemoveTimers = new Map<string, any>();

  ngOnInit(): void {
    console.log('🔔 FloatingNotificationComponent initialisé');

    // Initialiser ou s'assurer que le service est connecté
    this.notificationService.ensureConnected();

    // Écouter les nouvelles notifications
    this.subscription = this.notificationService.onNewNotification.subscribe(
      (notification) => {
        console.log('📬 Nouvelle notification reçue dans le composant:', notification);
        this.addNotification(notification);
      }
    );
  }

  ngOnDestroy(): void {
    // Unsubscribe des observables locaux seulement
    this.subscription?.unsubscribe();
    this.autoRemoveTimers.forEach((timer) => clearTimeout(timer));
    // NE PAS appeler disconnect() ici - le service est un singleton global
    // qui doit rester connecté tant que l'utilisateur est dans l'application
  }

  /**
   * Obtenir la dernière évolution (dernier validateur)
   */
  getLastEvolution(notif: NotificationToast): any {
    const evolutions = notif.event.evolutions;
    if (evolutions && evolutions.length > 0) {
      return evolutions[evolutions.length - 1];
    }
    return null;
  }

  private addNotification(notification: NotificationToast): void {
    // Limiter le nombre de notifications visibles
    if (this.visibleNotifications.length >= this.MAX_VISIBLE) {
      const oldest = this.visibleNotifications[this.visibleNotifications.length - 1];
      this.removeNotification(oldest);
    }

    this.visibleNotifications = [notification, ...this.visibleNotifications];

    // Configurer l'auto-suppression
    this.startAutoRemove(notification);
  }

  private startAutoRemove(notification: NotificationToast): void {
    const timer = setTimeout(() => {
      this.removeNotification(notification);
    }, this.DISPLAY_DURATION);

    this.autoRemoveTimers.set(notification.id, timer);
  }

  pauseAutoRemove(notification: NotificationToast): void {
    const timer = this.autoRemoveTimers.get(notification.id);
    if (timer) {
      clearTimeout(timer);
      this.autoRemoveTimers.delete(notification.id);
    }
  }

  resumeAutoRemove(notification: NotificationToast): void {
    // Reprendre avec un délai réduit
    const timer = setTimeout(() => {
      this.removeNotification(notification);
    }, 3000);

    this.autoRemoveTimers.set(notification.id, timer);
  }

  private removeNotification(notification: NotificationToast): void {
    const timer = this.autoRemoveTimers.get(notification.id);
    if (timer) {
      clearTimeout(timer);
      this.autoRemoveTimers.delete(notification.id);
    }

    this.visibleNotifications = this.visibleNotifications.filter(
      (n) => n.id !== notification.id
    );
  }

  onNotificationClick(notification: NotificationToast): void {
    // Marquer comme lu
    this.notificationService.markAsRead(notification.id);

    // Naviguer vers la page des demandes
    this.router.navigate(['/portail-admin/achat-process']);

    // Supprimer la notification
    this.removeNotification(notification);
  }

  dismissNotification(event: Event, notification: NotificationToast): void {
    event.stopPropagation();
    this.removeNotification(notification);
    this.notificationService.removeNotification(notification.id);
  }

  formatTime(date: Date): string {
    return date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  formatAmount(amount: number): string {
    if (!amount) return '';
    return new Intl.NumberFormat('fr-GN', {
      style: 'currency',
      currency: 'GNF',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  trackByNotif(index: number, notif: NotificationToast): string {
    return notif.id;
  }
}
