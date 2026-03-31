import { Injectable, inject } from '@angular/core';
import { AuthChatService } from '../Auth_Chat/auth-chat.service';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

declare global {
  interface Window {
    Pusher: any;
    Echo: Echo<any>;
  }
}

@Injectable({ providedIn: 'root' })
export class EchoService {
  private authService = inject(AuthChatService);
  private initialized = false;
  private connectionAttempts = 0;
  private maxAttempts = 5;

  initialize(): void {
    if (this.initialized || typeof window === 'undefined') return;

    const token = this.authService.getToken();
    if (!token) {
      console.error('❌ Token non disponible pour WebSocket');
      return;
    }

    try {
      // Désactiver les logs Pusher en production
      Pusher.logToConsole = false;
      window.Pusher = Pusher;

      window.Echo = new Echo({
        broadcaster: 'reverb',
        key: 'ltyst6nkypoawkhfj7ux',
        wsHost: 'betelcom-rh.com',
        wsPort: 443,
        wssPort: 443,
        forceTLS: true,
        enabledTransports: ['ws', 'wss'],
        disableStats: true,
        cluster: 'mt1',
        authEndpoint: 'https://betelcom-rh.com/api/broadcasting/auth',
        auth: {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        },
      });

      // Listen for connection events
      window.Echo.connector.pusher.connection.bind('connected', () => {
        this.connectionAttempts = 0;
      });

      window.Echo.connector.pusher.connection.bind('error', () => {
        this.handleConnectionError();
      });

      this.initialized = true;
    } catch {
      // Erreur d'initialisation silencieuse
    }
  }

  private handleConnectionError(): void {
    this.connectionAttempts++;
    if (this.connectionAttempts < this.maxAttempts) {
      setTimeout(() => {
        this.reconnect();
      }, 2000 * this.connectionAttempts);
    }
  }

  reconnect(): void {
    if (window.Echo) {
      try {
        window.Echo.connector.pusher.connect();
      } catch {
        // Erreur de reconnexion silencieuse
      }
    }
  }

  getEcho(): Echo<any> | null {
    return window.Echo || null;
  }

  isConnected(): boolean {
    return window.Echo?.connector?.pusher?.connection?.state === 'connected';
  }

  privateChannel(channelName: string) {
    if (!window.Echo) {
      return null;
    }
    return window.Echo.private(channelName);
  }

  leaveChannel(channelName: string): void {
    if (window.Echo) {
      window.Echo.leave(channelName);
    }
  }

  disconnect(): void {
    if (window.Echo) {
      window.Echo.disconnect();
      this.initialized = false;
    }
  }
}
