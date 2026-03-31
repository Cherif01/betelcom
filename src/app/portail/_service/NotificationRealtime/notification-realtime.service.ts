import { Injectable, inject, signal, OnDestroy } from '@angular/core';
import { EchoService } from '../Echo/echo.service';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { Subject, Subscription } from 'rxjs';

// ============================================
// INTERFACES - Structure exacte du backend
// ============================================

export interface EvolutionEvent {
  id: number;
  reference: string;
  description: string | null;
  status: string | null;
  processus: any;
  is_paid: boolean;
  etat: string | null;
  tva: number;
  total_brut: number;
  total_net: number;
  type_demande: string;
  details: Detail[] | null;
  files: FileItem[] | null;
  evolutions: Evolution[] | null;
  currentService: CurrentService | null;
  createdBy: User | null;
  updatedBy: User | null;
  created_at: string;
  updated_at: string;
}

export interface Detail {
  id: number;
  designation: string;
  nombre: number;
  unite: string;
  unit_price: number;
  prix_total: number;
}

export interface FileItem {
  id: number;
  path: string;
  file_name: string;
  file_type: string;
  file_size: number;
}

export interface Evolution {
  id: number;
  service: { id: number; libelle: string };
  user: { id: number; name: string; signature: string } | null;
  status: string;
  motif: string;
  action_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface CurrentService {
  id: number;
  evolution_id: number;
  libelle: string;
  status: string;
}

export interface User {
  id: number;
  name: string;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  role: string;
}

// Interface pour les notifications affichées
export interface NotificationToast {
  id: string;
  event: EvolutionEvent;
  message: string;
  timestamp: Date;
  isRead: boolean;
}

@Injectable({ providedIn: 'root' })
export class NotificationRealtimeService implements OnDestroy {
  private echoService = inject(EchoService);
  private publicService = inject(PublicServiceService);
  private toastr = inject(ToastrService);

  // Signals pour l'état
  notifications = signal<NotificationToast[]>([]);
  unreadCount = signal<number>(0);
  isConnected = signal<boolean>(false);

  // Subject pour émettre les nouvelles notifications
  private newNotification$ = new Subject<NotificationToast>();
  onNewNotification = this.newNotification$.asObservable();

  // Gestion des canaux
  private channels = new Map<number, any>();
  private subjects = new Map<number, Subject<EvolutionEvent>>();
  private userServiceIds: number[] = [];
  private initialized = false;
  private audioContext: AudioContext | null = null;
  private connectionCheckInterval: any = null;

  /**
   * Initialiser le service - Charger les services de l'utilisateur et s'abonner
   */
  initialize(): void {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    this.loadUserServicesAndSubscribe();
  }

  /**
   * Vérifier si le service est connecté et réinitialiser si nécessaire
   */
  ensureConnected(): void {
    if (!this.initialized || this.channels.size === 0) {
      this.initialized = false;
      this.initialize();
    }
  }

  /**
   * Charger les services de l'utilisateur connecté et s'abonner aux canaux
   */
  private loadUserServicesAndSubscribe(): void {
    this.publicService.getOne('auth', 'users/auth').subscribe({
      next: (res: any) => {
        const user = res.data;
        const services = user?.services;

        if (Array.isArray(services) && services.length > 0) {
          this.userServiceIds = services
            .map((s: any) => s.id)
            .filter((id: number) => id);

          if (this.userServiceIds.length > 0) {
            // Initialiser Echo puis s'abonner aux canaux
            this.echoService.initialize();
            setTimeout(() => {
              this.subscribeToAllServices();
            }, 2000);
          }
        }
      },
      error: () => {},
    });
  }

  /**
   * S'abonner à tous les services de l'utilisateur
   */
  private subscribeToAllServices(): void {
    this.userServiceIds.forEach((serviceId) => {
      this.listenToService(serviceId);
    });
    this.isConnected.set(true);

    // Démarrer la vérification périodique de la connexion
    this.startConnectionCheck();
  }

  /**
   * Vérifier périodiquement la connexion WebSocket
   */
  private startConnectionCheck(): void {
    // Nettoyer l'intervalle existant
    if (this.connectionCheckInterval) {
      clearInterval(this.connectionCheckInterval);
    }

    // Vérifier toutes les 60 secondes (réduit de 30s)
    this.connectionCheckInterval = setInterval(() => {
      const isConnected = this.echoService.isConnected();

      if (!isConnected) {
        this.echoService.reconnect();

        // Réabonner aux canaux après reconnexion
        setTimeout(() => {
          this.channels.clear();
          this.subscribeToAllServicesWithoutCheck();
        }, 3000);
      }
    }, 60000);
  }

  /**
   * S'abonner sans démarrer une nouvelle vérification (évite boucle infinie)
   */
  private subscribeToAllServicesWithoutCheck(): void {
    this.userServiceIds.forEach((serviceId) => {
      this.listenToService(serviceId);
    });
    this.isConnected.set(true);
  }

  /**
   * Écouter un canal de service spécifique
   * Le backend envoie l'événement '.nouvelle.evolution' sur le canal private-service.{serviceId}
   */
  listenToService(serviceId: number): void {
    if (this.channels.has(serviceId)) {
      return;
    }

    const echo = this.echoService.getEcho();
    if (!echo) {
      this.echoService.initialize();
      setTimeout(() => this.listenToService(serviceId), 2000);
      return;
    }

    const subject = new Subject<EvolutionEvent>();
    this.subjects.set(serviceId, subject);

    try {
      // S'abonner au canal privé - format: private-service.{serviceId}
      const channel = echo.private(`service.${serviceId}`);

      // Écouter l'événement avec le point (.) requis pour broadcastAs()
      channel.listen('.nouvelle.evolution', (event: EvolutionEvent) => {
        subject.next(event);
        this.handleNewEvolution(event);
      });

      this.channels.set(serviceId, channel);

      // Écouter les erreurs de souscription
      channel.error(() => {
        this.channels.delete(serviceId);
        setTimeout(() => this.listenToService(serviceId), 5000);
      });

    } catch {
      // Retenter après une erreur
      setTimeout(() => {
        this.channels.delete(serviceId);
        this.listenToService(serviceId);
      }, 5000);
    }
  }

  /**
   * Traiter une nouvelle évolution reçue du backend
   */
  private handleNewEvolution(event: EvolutionEvent): void {
    // Trouver le dernier validateur (celui qui a envoyé)
    const lastEvolution = event.evolutions?.length
      ? event.evolutions[event.evolutions.length - 1]
      : null;

    const notification: NotificationToast = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      event,
      message: this.buildNotificationMessage(event, lastEvolution),
      timestamp: new Date(),
      isRead: false,
    };

    // Ajouter la notification (max 50)
    this.notifications.update((notifs) => [notification, ...notifs].slice(0, 50));
    this.unreadCount.update((count) => count + 1);

    // Émettre pour le FloatingNotificationComponent
    this.newNotification$.next(notification);

    // Jouer le son
    this.playNotificationSound();
  }

  /**
   * Construire le message de notification
   */
  private buildNotificationMessage(event: EvolutionEvent, lastEvolution: Evolution | null): string {
    const type = event.type_demande || 'Demande';
    const reference = event.reference || 'N/A';

    // Si on a l'info du dernier validateur
    if (lastEvolution?.user?.name) {
      const senderName = lastEvolution.user.name;
      const fromService = lastEvolution.service?.libelle || '';
      if (fromService) {
        return `${senderName} (${fromService}) vous a transmis la ${type.toLowerCase()} ${reference}`;
      }
      return `${senderName} vous a transmis la ${type.toLowerCase()} ${reference}`;
    }

    // Si on a le service courant
    if (event.currentService?.libelle) {
      return `Nouvelle ${type.toLowerCase()} ${reference} reçue - ${event.currentService.libelle}`;
    }

    // Fallback
    const initiateur = event.createdBy?.name || 'Quelqu\'un';
    return `${initiateur} a initié la ${type.toLowerCase()} ${reference}`;
  }

  /**
   * Afficher un toast de notification
   */
  private showToastNotification(notification: NotificationToast): void {
    const title = `📬 ${notification.event.reference}`;
    const message = notification.message;

    this.toastr.info(message, title, {
      timeOut: 8000,
      positionClass: 'toast-bottom-right',
      enableHtml: true,
      progressBar: true,
      closeButton: true,
      tapToDismiss: true,
      toastClass: 'ngx-toastr custom-notification-toast',
    });
  }

  /**
   * Jouer le son de notification
   */
  playNotificationSound(): void {
    try {
      // Son WhatsApp en base64
      const soundBase64 = `data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAABhgC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAAYYVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//tQZAAP8AAAaQAAAAgAAA0gAAABAAABpAAAACAAADSAAAAETEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV`;

      const audio = new Audio(soundBase64);
      audio.volume = 0.7;
      audio.play().catch((e) => {
        console.warn('Impossible de jouer le son:', e);
        this.playFallbackSound();
      });
    } catch (e) {
      console.error('Erreur son notification:', e);
      this.playFallbackSound();
    }
  }

  /**
   * Son de fallback avec Web Audio API
   */
  private playFallbackSound(): void {
    try {
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      // Son de notification (deux notes)
      oscillator.frequency.setValueAtTime(880, this.audioContext.currentTime);
      oscillator.frequency.setValueAtTime(1174.66, this.audioContext.currentTime + 0.1);

      gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);

      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.3);
    } catch (e) {
      console.warn('Fallback sound failed:', e);
    }
  }

  /**
   * Marquer une notification comme lue
   */
  markAsRead(notificationId: string): void {
    this.notifications.update((notifs) =>
      notifs.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      )
    );
    this.updateUnreadCount();
  }

  /**
   * Marquer toutes les notifications comme lues
   */
  markAllAsRead(): void {
    this.notifications.update((notifs) =>
      notifs.map((n) => ({ ...n, isRead: true }))
    );
    this.unreadCount.set(0);
  }

  /**
   * Supprimer une notification
   */
  removeNotification(notificationId: string): void {
    this.notifications.update((notifs) =>
      notifs.filter((n) => n.id !== notificationId)
    );
    this.updateUnreadCount();
  }

  /**
   * Vider toutes les notifications
   */
  clearAll(): void {
    this.notifications.set([]);
    this.unreadCount.set(0);
  }

  private updateUnreadCount(): void {
    const count = this.notifications().filter((n) => !n.isRead).length;
    this.unreadCount.set(count);
  }

  /**
   * Se désabonner d'un service spécifique
   */
  leaveService(serviceId: number): void {
    if (this.channels.has(serviceId)) {
      this.echoService.leaveChannel(`service.${serviceId}`);
      this.channels.delete(serviceId);
    }
    if (this.subjects.has(serviceId)) {
      this.subjects.get(serviceId)!.complete();
      this.subjects.delete(serviceId);
    }
  }

  /**
   * Se désabonner de tous les canaux
   */
  disconnect(): void {
    // Arrêter la vérification périodique
    if (this.connectionCheckInterval) {
      clearInterval(this.connectionCheckInterval);
      this.connectionCheckInterval = null;
    }

    this.channels.forEach((_, serviceId) => this.leaveService(serviceId));
    this.isConnected.set(false);
    this.initialized = false;
  }

  /**
   * Forcer la reconnexion
   */
  reconnect(): void {
    this.disconnect();
    setTimeout(() => {
      this.initialize();
    }, 1000);
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.echoService.disconnect();
  }
}
