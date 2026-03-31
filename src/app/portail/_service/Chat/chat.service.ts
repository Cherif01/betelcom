import { Injectable, inject } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

export interface User {
  id: number;
  name: string;
  email: string;
  image?: string;
  is_online: number;
  role?: string;
  telephone?: string;
  status?: number;
  avatar?: string;
  adresse?: string;
  last_seen?: string;
  unread_messages?: number;
  last_message?: Message;
}

export interface Message {
  id: number;
  message: string;
  created_at: string;
  is_seen: number;
  sender: User;
  receiver: User;
  files?: MessageFile[];
  sending?: boolean;
  failed?: boolean;
  tempId?: string;
  uniqueKey?: string;
  type?: 'text' | 'voice';
  voice?: string;
  voice_duration?: number;
  isPlaying?: boolean;
  playProgress?: number;
}

export interface MessageFile {
  id: number;
  filename: string;
  path: string;
  type: string;
  size?: number;
}

export interface FilePreview {
  file: File;
  name: string;
  type: string;
  size: number;
  preview?: string;
  isImage: boolean;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private publicService = inject(PublicServiceService);

  // ═══════════════════════════════════════════════════════════════════════
  // CHARGEMENT INITIAL - AVEC LOADER (skipLoader = false)
  // ═══════════════════════════════════════════════════════════════════════

  loadUsers(): Observable<any> {
    return this.publicService.getall('chatbot', 'users', false).pipe(
      timeout(10000),
      retry(2),
      catchError((err) => throwError(() => err))
    );
  }

  loadMessages(receiverId: number): Observable<any> {
    return this.publicService.getInURL('chatbot', 'messages', receiverId, true); // Loader pour chargement initial
  }

  sendMessage(data: FormData): Observable<any> {
    return this.publicService
      .create('chatbot', 'send-message', data, true) // Skip loader - on a l'indicateur "sending"
      .pipe(
        timeout(30000),
        catchError((err) => throwError(() => err))
      );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POLLING & TYPING - SANS LOADER (skipLoader = true)
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Envoie le statut de frappe - SKIP loader
   */
  sendTypingStatus(receiverId: number, isTyping: boolean): Observable<any> {
    return this.publicService
      .create(
        'chatbot',
        'typing',
        { receiver_id: receiverId, is_typing: isTyping },
        true // ✅ SKIP loader
      )
      .pipe(
        timeout(5000),
        catchError(() => of(null))
      );
  }

  /**
   * Récupère le statut de frappe d'un utilisateur (polling)
   * SKIP loader pour éviter le clignotement
   * NOTE: Désactivé car l'API ne supporte pas cette route
   */
  getTypingStatus(userId: number): Observable<any> {
    // Route non supportée par l'API, retourner directement false
    return of({ data: { is_typing: false } });
  }

  /**
   * Polling des messages - SKIP loader pour éviter le clignotement
   */
  pollMessages(receiverId: number): Observable<any> {
    return this.publicService
      .getInURL('chatbot', 'messages', receiverId, true) // ✅ SKIP loader
      .pipe(
        timeout(10000),
        catchError(() => of({ data: [] }))
      );
  }

  /**
   * Marquer comme lu - SKIP loader
   */
  markAsRead(senderId: number): Observable<any> {
    return this.publicService
      .create('chatbot', 'mark-read', { sender_id: senderId }, true) // ✅ SKIP loader
      .pipe(
        timeout(5000),
        catchError(() => of(null))
      );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // UTILITAIRES
  // ═══════════════════════════════════════════════════════════════════════

  generateTempId(): string {
    return `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  createFilePreview(file: File): Promise<FilePreview> {
    return new Promise((resolve) => {
      const isImage = file.type.startsWith('image/');
      const preview: FilePreview = {
        file,
        name: file.name,
        type: file.type,
        size: file.size,
        isImage,
      };
      if (isImage) {
        const reader = new FileReader();
        reader.onload = (e) => {
          preview.preview = e.target?.result as string;
          resolve(preview);
        };
        reader.onerror = () => resolve(preview);
        reader.readAsDataURL(file);
      } else {
        resolve(preview);
      }
    });
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }
}
