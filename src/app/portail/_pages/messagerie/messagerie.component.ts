import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  signal,
  computed,
  inject,
  ChangeDetectorRef,
  HostListener,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatBadgeModule } from '@angular/material/badge';
import { MatRippleModule } from '@angular/material/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  ChatService,
  User,
  Message,
  FilePreview,
} from '../../_service/Chat/chat.service';
import { EchoService } from '../../_service/Echo/echo.service';
import { AuthChatService } from '../../_service/Auth_Chat/auth-chat.service';
import { AudioRecorderService } from '../../_service/AudioRecorder/audio-recorder.service';
import { interval, Subscription } from 'rxjs';
import { trigger, transition, style, animate } from '@angular/animations';
import { BASE_URL } from '../../../config';

interface Toast {
  id: string;
  user: User;
  message: string;
  timestamp: Date;
}

@Component({
  selector: 'app-messagerie',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatBadgeModule,
    MatRippleModule,
    MatTooltipModule,
    MatMenuModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './messagerie.component.html',
  styleUrl: './messagerie.component.scss',
  animations: [
    trigger('toastAnim', [
      transition(':enter', [
        style({ transform: 'translateX(-100%)', opacity: 0 }),
        animate(
          '300ms cubic-bezier(0.4, 0, 0.2, 1)',
          style({ transform: 'translateX(0)', opacity: 1 })
        ),
      ]),
      transition(':leave', [
        animate(
          '250ms ease-out',
          style({ transform: 'translateX(-100%)', opacity: 0 })
        ),
      ]),
    ]),
    trigger('badgeAnim', [
      transition(':enter', [
        style({ transform: 'scale(0)' }),
        animate(
          '300ms cubic-bezier(0.68, -0.55, 0.265, 1.55)',
          style({ transform: 'scale(1)' })
        ),
      ]),
    ]),
  ],
})
export class MessagerieComponent implements OnInit, OnDestroy {
  @ViewChild('messagesContainer') messagesContainer!: ElementRef;
  @ViewChild('messageInput') messageInput!: ElementRef;
  @ViewChild('fileInput') fileInput!: ElementRef;

  @HostListener('document:keydown', ['$event'])
  handleKeydown(event: KeyboardEvent) {
    this.onPreviewKeydown(event);
  }

  private chatService = inject(ChatService);
  private echoService = inject(EchoService);
  private authService = inject(AuthChatService);
  private audioRecorder = inject(AudioRecorderService);
  private cdr = inject(ChangeDetectorRef);

  currentUserId: number | null = null;
  infoUser: any = null;
  Array = Array; // Pour utiliser Array.from dans le template

  users = signal<User[]>([]);
  selectedUser = signal<User | null>(null);
  messages = signal<Message[]>([]);
  newMessage = signal('');
  searchQuery = signal('');
  isLoading = signal(false);
  isLoadingMessages = signal(false);
  isSending = signal(false);
  isReceiverTyping = signal(false);
  typingUsers = signal<Map<number, boolean>>(new Map());
  selectedFiles = signal<FilePreview[]>([]);
  pendingMessages = signal<any[]>([]);

  // Toast System
  toasts = signal<Toast[]>([]);
  private readonly TOAST_DURATION = 5000;
  private readonly MAX_TOASTS = 3;
  highlightedUsers = signal<Set<number>>(new Set());

  // File Preview Modal
  previewOpen = signal(false);
  previewFile = signal<any>(null);
  previewFiles = signal<any[]>([]);
  previewIndex = signal(0);
  pdfZoom = signal(100);

  // Audio Recording
  isRecording = signal(false);
  recordingDuration = signal(0);
  private audioBlob: Blob | null = null;
  private recordingInterval: any;
  private currentAudio: HTMLAudioElement | null = null;
  private currentPlayingMessageId: number | string | null = null;

  // Broadcast & Share Mode
  isBroadcastMode = signal(false);
  selectedUsersForBroadcast = signal<Set<number>>(new Set());
  broadcastProgress = signal<{ total: number; sent: number; failed: number }>({
    total: 0,
    sent: 0,
    failed: 0,
  });
  isBroadcasting = signal(false);

  // Share Message Mode
  isShareMode = signal(false);
  messageToShare = signal<Message | null>(null);
  selectedUsersForShare = signal<Set<number>>(new Set());
  shareProgress = signal<{ total: number; sent: number; failed: number }>({
    total: 0,
    sent: 0,
    failed: 0,
  });
  isSharing = signal(false);

  // Emoji Picker
  showEmojiPicker = signal(false);

  // Lock Screen System
  isLocked = signal(false);
  showLockOverlay = signal(false);
  lockCode = signal('');
  lockCodeInput = signal('');
  lockError = signal('');
  isSettingNewCode = signal(false);
  newCodeStep = signal(1); // 1 = enter new code, 2 = confirm code
  tempNewCode = signal('');
  private readonly LOCK_CODE_KEY = 'messagerie_lock_code';
  private readonly LOCK_STATE_KEY = 'messagerie_lock_state';

  emojiCategories = [
    { name: 'Smileys', emojis: ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐'] },
    { name: 'Gestes', emojis: ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋', '🤝', '👏', '🙌', '👐', '🤲', '🙏', '✍️', '💪', '🦾', '🦿', '🦵', '🦶'] },
    { name: 'Coeurs', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️'] },
    { name: 'Objets', emojis: ['🎉', '🎊', '🎁', '🎈', '🎂', '🍰', '🧁', '☕', '🍵', '🍺', '🍻', '🥂', '🍷', '🍾', '📱', '💻', '⌨️', '🖥️', '📷', '📹', '🎬', '🎤', '🎧', '🎵', '🎶', '🎸', '🎹', '🎺', '🎷', '🥁'] },
    { name: 'Nature', emojis: ['🌞', '🌝', '🌛', '🌜', '🌚', '🌕', '🌖', '🌗', '🌘', '🌑', '🌒', '🌓', '🌔', '🌙', '⭐', '🌟', '✨', '💫', '☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '🌨️', '❄️', '🌈'] }
  ];
  selectedEmojiCategory = signal(0);

  private typingTimeout: any;
  private typingTimeouts: Map<number, any> = new Map();
  private messageCounter = 0;
  private readonly MAX_RETRY = 3;
  private readonly TYPING_DEBOUNCE = 2000;
  private readonly TYPING_EXPIRE = 4000;
  private isTypingNotified = false;

  private serverMessageIds = new Set<number>();
  private pendingTempIds = new Map<string, boolean>();
  private isSendingMessage = false;
  private lastSentTimestamp = 0;
  private pollingSubscription?: Subscription;
  private readonly POLLING_INTERVAL = 3000;

  // Contrôle de l'activité du composant
  private isComponentActive = false;
  private visibilityChangeHandler: (() => void) | null = null;

  filteredUsers = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    if (!query) return this.users();
    return this.users().filter(
      (u) =>
        u.name?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query)
    );
  });

  sortedUsers = computed(() => {
    return [...this.filteredUsers()].sort((a, b) => {
      const unreadA = a.unread_messages || 0;
      const unreadB = b.unread_messages || 0;
      if (unreadA > 0 && unreadB === 0) return -1;
      if (unreadA === 0 && unreadB > 0) return 1;
      if (a.is_online && !b.is_online) return -1;
      if (!a.is_online && b.is_online) return 1;
      const timeA = this.parseDate(a.last_message?.created_at)?.getTime() || 0;
      const timeB = this.parseDate(b.last_message?.created_at)?.getTime() || 0;
      return timeB - timeA;
    });
  });

  groupedMessages = computed(() => {
    const msgs = this.messages();
    const groups: { date: string; dateKey: string; messages: Message[] }[] = [];
    let currentDate = '';
    msgs.forEach((msg, idx) => {
      const msgDate = this.getMessageDateLabel(msg.created_at);
      if (msgDate !== currentDate) {
        currentDate = msgDate;
        groups.push({
          date: msgDate,
          dateKey: `date_${idx}_${msgDate.replace(/\s/g, '_')}`,
          messages: [msg],
        });
      } else if (groups.length > 0) {
        groups[groups.length - 1].messages.push(msg);
      }
    });
    return groups;
  });

  ngOnInit(): void {
    this.isComponentActive = true;
    this.initializeLockScreen();
    this.setupVisibilityListener();
    if (this.authService.getToken()) this.initializeChat();
  }

  // Écouter les changements de visibilité de la page
  private setupVisibilityListener(): void {
    this.visibilityChangeHandler = () => {
      if (document.hidden) {
        // Page cachée - arrêter le polling
        this.stopPolling();
      } else if (this.isComponentActive && this.selectedUser()) {
        // Page visible et composant actif - reprendre le polling
        this.startPolling();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityChangeHandler);
  }

  ngOnDestroy(): void {
    this.isComponentActive = false;
    if (this.visibilityChangeHandler) {
      document.removeEventListener('visibilitychange', this.visibilityChangeHandler);
      this.visibilityChangeHandler = null;
    }
    this.cleanup();
  }

  // ═══════════════════════════════════════════════════════════════════════
  // TOAST SYSTEM
  // ═══════════════════════════════════════════════════════════════════════
  private showToast(user: User, messageContent: string): void {
    const selected = this.selectedUser();
    if (selected?.id === user.id) return;

    const toast: Toast = {
      id: `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      user,
      message:
        messageContent.length > 50
          ? messageContent.substring(0, 47) + '...'
          : messageContent,
      timestamp: new Date(),
    };

    this.toasts.update((toasts) => {
      const newToasts = [toast, ...toasts];
      return newToasts.length > this.MAX_TOASTS
        ? newToasts.slice(0, this.MAX_TOASTS)
        : newToasts;
    });

    this.playNotificationSound();
    setTimeout(() => this.dismissToast(toast.id), this.TOAST_DURATION);
  }

  dismissToast(toastId: string): void {
    this.toasts.update((toasts) => toasts.filter((t) => t.id !== toastId));
  }

  onToastClick(toast: Toast): void {
    this.selectUser(toast.user);
    this.dismissToast(toast.id);
  }

  private playNotificationSound(): void {
    try {
      const audio = new Audio(
        'data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2teleQ47mNPWqWAXCE2t5OOzYQsCR6La35RjDQhRsfTsuV8EAEWq6/G5XAAAQKfn77ZaAAA9pOXtsVgAADqh4uquVgAAOJ/g6KtUAAA1nN7lqFIAADKZ2+KlUAAAL5bY36JOAAA='
      );
      audio.volume = 0.3;
      audio.play().catch(() => {});
    } catch (e) {}
  }

  private triggerHighlight(userId: number): void {
    this.highlightedUsers.update((set) => {
      const newSet = new Set(set);
      newSet.add(userId);
      return newSet;
    });
    setTimeout(() => {
      this.highlightedUsers.update((set) => {
        const newSet = new Set(set);
        newSet.delete(userId);
        return newSet;
      });
    }, 600);
  }

  isHighlighted(userId: number): boolean {
    return this.highlightedUsers().has(userId);
  }

  private initializeChat(): void {
    this.authService.loadUserInfo().subscribe({
      next: (res: any) => {
        this.infoUser = res.data || res;
        this.currentUserId = this.infoUser?.id || res.data?.id;
        if (!this.currentUserId) {
          return;
        }
        this.echoService.initialize();
        this.loadUsers();
        setTimeout(() => {
          this.setupWebSocketListeners();
          // Ne démarrer le polling que si le composant est actif
          if (this.isComponentActive && !document.hidden) {
            this.startPolling();
          }
          this.startTypingPolling();
        }, 1500);
      },
      error: () => {},
    });
  }

  private startPolling(): void {
    // Ne pas démarrer si le composant n'est pas actif ou la page est cachée
    if (!this.isComponentActive || document.hidden) return;
    if (this.pollingSubscription) return;

    this.pollingSubscription = interval(this.POLLING_INTERVAL).subscribe(() => {
      // Vérifier à chaque tick si on doit continuer
      if (!this.isComponentActive || document.hidden) {
        this.stopPolling();
        return;
      }
      const selected = this.selectedUser();
      if (selected && !this.isSendingMessage) this.pollMessages(selected.id);
    });
  }

  private startTypingPolling(): void {
    // Désactivé - L'API ne supporte pas la route typing-status
    // Le typing est géré via WebSocket uniquement
    return;
  }

  private stopPolling(): void {
    this.pollingSubscription?.unsubscribe();
    this.pollingSubscription = undefined;
  }

  private pollMessages(receiverId: number): void {
    if (this.isSendingMessage) return;
    this.chatService.pollMessages(receiverId).subscribe({
      next: (res) => {
        const serverMessages: any[] = res.data || [];
        const currentMessages = this.messages();
        const displayedRealIds = new Set<number>();
        currentMessages.forEach((m) => {
          if (m.id && m.id > 0) displayedRealIds.add(m.id);
        });

        const newServerMessages = serverMessages.filter((serverMsg: any) => {
          const msgId = serverMsg.id;
          if (displayedRealIds.has(msgId)) return false;
          if (this.serverMessageIds.has(msgId)) return false;
          const senderId = serverMsg.sender?.id || serverMsg.sender_id;
          if (senderId === this.currentUserId) {
            const hasPendingOptimistic = currentMessages.some(
              (m) => m.id === 0 && m.tempId && this.pendingTempIds.has(m.tempId)
            );
            if (hasPendingOptimistic) {
              this.confirmOptimisticMessage(serverMsg);
              return false;
            }
            const timeSinceLastSent = Date.now() - this.lastSentTimestamp;
            if (timeSinceLastSent < 2000) {
              this.serverMessageIds.add(msgId);
              return false;
            }
          }
          return true;
        });

        if (newServerMessages.length > 0) {
          newServerMessages.forEach((serverMsg: any) => {
            const senderId = serverMsg.sender?.id || serverMsg.sender_id;
            const msgId = serverMsg.id;
            this.serverMessageIds.add(msgId);
            if (senderId !== this.currentUserId) {
              const message = this.createMessageWithUniqueKey(serverMsg);
              this.messages.update((msgs) => [...msgs, message]);
              this.setUserTyping(senderId, false);
            }
          });
          this.scrollToBottom();
          this.cdr.detectChanges();
          const lastMsg = newServerMessages[newServerMessages.length - 1];
          if (lastMsg.sender?.id !== this.currentUserId) {
            this.updateUserLastMessage(
              this.createMessageWithUniqueKey(lastMsg)
            );
          }
        }
      },
      error: () => {},
    });
  }

  private confirmOptimisticMessage(serverMsg: any): void {
    const msgId = serverMsg.id;
    this.serverMessageIds.add(msgId);
    this.messages.update((msgs) =>
      msgs.map((m) => {
        if (m.id === 0 && m.tempId && this.pendingTempIds.has(m.tempId)) {
          const serverFiles = this.normalizeFiles(serverMsg.files);
          const localFiles = m.files || [];
          const mergedFiles = localFiles.map((lf, idx) => {
            const sf = serverFiles[idx];
            return sf
              ? {
                  ...lf,
                  id: sf.id || lf.id,
                  path: lf.path?.startsWith('data:')
                    ? lf.path
                    : sf.path || lf.path,
                }
              : lf;
          });
          this.pendingTempIds.delete(m.tempId);
          return {
            ...m,
            id: msgId,
            created_at: serverMsg.created_at || m.created_at,
            is_seen: serverMsg.is_seen ?? m.is_seen,
            files: mergedFiles.length > 0 ? mergedFiles : serverFiles,
            sending: false,
            failed: false,
          };
        }
        return m;
      })
    );
  }

  private cleanup(): void {
    if (this.typingTimeout) clearTimeout(this.typingTimeout);
    this.typingTimeouts.forEach((t) => clearTimeout(t));
    this.typingTimeouts.clear();
    this.stopPolling();
    if (this.currentUserId)
      this.echoService.leaveChannel(`chat.${this.currentUserId}`);
    const selected = this.selectedUser();
    if (selected && this.isTypingNotified)
      this.chatService.sendTypingStatus(selected.id, false).subscribe();
    // Cleanup audio
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }
    if (this.recordingInterval) {
      clearInterval(this.recordingInterval);
    }
    if (this.isRecording()) {
      this.audioRecorder.cancelRecording();
    }
  }

  loadUsers(): void {
    this.isLoading.set(true);
    this.chatService.loadUsers().subscribe({
      next: (res) => {
        const usersData = res.data || res || [];
        this.users.set(Array.isArray(usersData) ? usersData : []);
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  loadConversation(receiverId: number): void {
    this.isLoadingMessages.set(true);
    this.serverMessageIds.clear();
    this.pendingTempIds.clear();
    this.chatService.loadMessages(receiverId).subscribe({
      next: (res) => {
        const rawData = res.data || [];
        const data = rawData.map((m: any, idx: number) => {
          const message = this.createMessageWithUniqueKey({ ...m, _idx: idx });
          if (message.id && message.id > 0)
            this.serverMessageIds.add(message.id);
          return message;
        });
        this.messages.set(data);
        this.isLoadingMessages.set(false);
        setTimeout(() => this.scrollToBottom(), 150);
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoadingMessages.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  private setupWebSocketListeners(): void {
    const channel = this.echoService.privateChannel(
      `chat.${this.currentUserId}`
    );
    if (!channel) {
      return;
    }

    // Messages
    channel.listen('.message.sent', (data: any) => {
      this.handleIncomingMessage(data);
    });

    // Typing - écouter le nom exact défini dans broadcastAs()
    channel.listen('.user.typing', (data: any) => {
      this.handleTypingEvent(data);
    });

    // Alternative sans le point (avec namespace complet)
    channel.listen('UserTyping', (data: any) => {
      this.handleTypingEvent(data);
    });

    // Écouter TOUS les événements sur le canal avec bind_global
    try {
      const echo = this.echoService.getEcho();
      if (echo?.connector?.pusher) {
        echo.connector.pusher.bind_global((eventName: string, data: any) => {
          // Capturer les événements typing peu importe leur nom exact
          if (eventName.toLowerCase().includes('typing')) {
            this.handleTypingEvent(data);
          }
        });
      }
    } catch (e) {
      // bind_global non disponible - ignorer
    }
  }

  private handleIncomingMessage(data: any): void {
    const msg = data.message || data;
    const senderId = msg.sender?.id || msg.sender_id;
    const msgId = msg.id;

    if (senderId === this.currentUserId) {
      if (msgId) this.serverMessageIds.add(msgId);
      return;
    }
    if (msgId && this.serverMessageIds.has(msgId)) return;
    if (msgId) this.serverMessageIds.add(msgId);

    const message = this.createMessageWithUniqueKey(msg);
    const selected = this.selectedUser();
    const senderUser = this.users().find((u) => u.id === senderId);

    if (selected && senderId === selected.id) {
      this.messages.update((msgs) => [...msgs, message]);
      this.setUserTyping(selected.id, false);
      this.scrollToBottom();
      this.cdr.detectChanges();
    } else if (senderUser) {
      const messageContent =
        msg.message || (msg.files?.length ? '📎 Fichier' : 'Nouveau message');
      this.showToast(senderUser, messageContent);
    }

    if (senderId) {
      const isCurrentConversation = selected?.id === senderId;
      this.updateUserUnreadCount(senderId, isCurrentConversation);
      this.updateUserLastMessage(message);
      if (!isCurrentConversation) this.triggerHighlight(senderId);
    }
  }

  private handleTypingEvent(data: any): void {
    // Les données peuvent être encapsulées différemment selon le broadcaster
    const payload = data?.data || data;

    // Extraire l'ID utilisateur de différentes structures possibles
    const userId =
      payload.user_id ||
      payload.sender_id ||
      payload.userId ||
      payload.user?.id ||
      payload.sender?.id ||
      payload.from_user_id ||
      data.user_id ||
      data.userId;

    // Extraire le status de typing
    const isTyping =
      payload.is_typing ??
      payload.isTyping ??
      payload.typing ??
      data.is_typing ??
      data.isTyping ??
      true;

    if (userId && userId !== this.currentUserId) {
      this.setUserTyping(Number(userId), Boolean(isTyping));
      this.cdr.detectChanges();
    }
  }

  setUserTyping(userId: number, isTyping: boolean): void {
    const newMap = new Map(this.typingUsers());
    if (isTyping) {
      newMap.set(userId, true);
      const existingTimeout = this.typingTimeouts.get(userId);
      if (existingTimeout) clearTimeout(existingTimeout);
      const timeout = setTimeout(() => {
        const map = new Map(this.typingUsers());
        map.delete(userId);
        this.typingUsers.set(map);
        const selected = this.selectedUser();
        if (selected?.id === userId) {
          this.isReceiverTyping.set(false);
          this.cdr.detectChanges();
        }
      }, this.TYPING_EXPIRE);
      this.typingTimeouts.set(userId, timeout);
    } else {
      newMap.delete(userId);
      const existingTimeout = this.typingTimeouts.get(userId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
        this.typingTimeouts.delete(userId);
      }
    }
    this.typingUsers.set(newMap);
    const selected = this.selectedUser();
    if (selected?.id === userId) {
      this.isReceiverTyping.set(isTyping);
      if (isTyping) this.scrollToBottom();
      this.cdr.detectChanges();
    }
  }

  isUserTyping(userId: number): boolean {
    return this.typingUsers().get(userId) === true;
  }

  onMessageInput(): void {
    const selected = this.selectedUser();
    if (!selected) return;
    if (!this.isTypingNotified) {
      this.chatService.sendTypingStatus(selected.id, true).subscribe();
      this.isTypingNotified = true;
    }
    clearTimeout(this.typingTimeout);
    this.typingTimeout = setTimeout(() => {
      this.chatService.sendTypingStatus(selected.id, false).subscribe();
      this.isTypingNotified = false;
    }, this.TYPING_DEBOUNCE);
  }

  // Simuler le typing de l'autre utilisateur pour tester l'UI
  simulateTyping(): void {
    const selected = this.selectedUser();
    if (!selected) {
      return;
    }

    // Forcer directement le signal
    this.isReceiverTyping.set(true);
    this.typingUsers.update(map => {
      const newMap = new Map(map);
      newMap.set(selected.id, true);
      return newMap;
    });
    this.cdr.detectChanges();
    this.scrollToBottom();

    // Arrêter après 5 secondes
    setTimeout(() => {
      this.isReceiverTyping.set(false);
      this.typingUsers.update(map => {
        const newMap = new Map(map);
        newMap.delete(selected.id);
        return newMap;
      });
      this.cdr.detectChanges();
    }, 5000);
  }

  selectUser(user: User): void {
    if (this.selectedUser()?.id === user.id) return;
    const previous = this.selectedUser();
    if (previous && this.isTypingNotified) {
      this.chatService.sendTypingStatus(previous.id, false).subscribe();
      this.isTypingNotified = false;
    }
    this.selectedUser.set(user);
    this.messages.set([]);
    this.serverMessageIds.clear();
    this.pendingTempIds.clear();
    this.isReceiverTyping.set(this.isUserTyping(user.id));
    this.loadConversation(user.id);
    this.users.update((users) =>
      users.map((u) => (u.id === user.id ? { ...u, unread_messages: 0 } : u))
    );
    setTimeout(() => this.messageInput?.nativeElement?.focus(), 100);
  }

  sendMessage(): void {
    const content = this.newMessage().trim();
    const selected = this.selectedUser();
    const files = this.selectedFiles();
    if ((!content && files.length === 0) || !selected) return;

    this.isSendingMessage = true;
    this.lastSentTimestamp = Date.now();
    this.chatService.sendTypingStatus(selected.id, false).subscribe();
    clearTimeout(this.typingTimeout);
    this.isTypingNotified = false;

    const tempId = this.chatService.generateTempId();
    this.messageCounter++;
    this.pendingTempIds.set(tempId, true);

    const tempMessage: Message = {
      id: 0,
      tempId,
      sender: { ...this.infoUser, id: this.currentUserId },
      receiver: selected,
      message: content,
      created_at: this.formatDateForApi(new Date()),
      is_seen: 0,
      sending: true,
      uniqueKey: tempId,
      files: files.map((f, i) => ({
        id: i,
        filename: f.name,
        path: f.preview || '',
        type: f.type,
      })),
    };

    this.messages.update((msgs) => [...msgs, tempMessage]);
    this.scrollToBottom();

    const messageContent = content;
    const messageFiles = [...files];
    this.newMessage.set('');
    this.selectedFiles.set([]);
    this.isSending.set(true);

    this.executeSend(tempId, messageContent, messageFiles, selected.id);
  }

  private executeSend(
    tempId: string,
    content: string,
    files: FilePreview[],
    receiverId: number
  ): void {
    const formData = new FormData();
    formData.append('receiver_id', receiverId.toString());
    if (content) formData.append('message', content);
    files.forEach((f, i) => formData.append(`files[${i}]`, f.file));

    this.chatService.sendMessage(formData).subscribe({
      next: (res) => {
        this.isSending.set(false);
        const newMsg = res.data?.message || res.data;
        const newMsgId = newMsg?.id;
        if (newMsgId) this.serverMessageIds.add(newMsgId);

        this.messages.update((msgs) =>
          msgs.map((m) => {
            if (m.tempId === tempId) {
              const serverFiles = this.normalizeFiles(newMsg.files);
              const localFiles = m.files || [];
              const mergedFiles = localFiles.map((lf, idx) => {
                const sf = serverFiles[idx];
                return sf
                  ? {
                      ...lf,
                      id: sf.id || lf.id,
                      path: lf.path?.startsWith('data:')
                        ? lf.path
                        : sf.path || lf.path,
                    }
                  : lf;
              });
              return {
                ...m,
                id: newMsgId || m.id,
                created_at: newMsg.created_at || m.created_at,
                is_seen: newMsg.is_seen ?? m.is_seen,
                files: mergedFiles.length > 0 ? mergedFiles : serverFiles,
                sending: false,
                failed: false,
              };
            }
            return m;
          })
        );

        this.pendingTempIds.delete(tempId);
        this.updateUserLastMessage(this.createMessageWithUniqueKey(newMsg));
        this.cdr.detectChanges();
        setTimeout(() => {
          this.isSendingMessage = false;
        }, 500);
      },
      error: () => {
        this.isSending.set(false);
        this.isSendingMessage = false;
        this.messages.update((msgs) =>
          msgs.map((m) =>
            m.tempId === tempId ? { ...m, sending: false, failed: true } : m
          )
        );
        this.pendingTempIds.delete(tempId);
        this.pendingMessages.update((p) => [
          ...p,
          { tempId, content, files, receiverId, retryCount: 1 },
        ]);
        this.cdr.detectChanges();
      },
    });
  }

  retryMessage(tempId: string): void {
    const pending = this.pendingMessages().find((p) => p.tempId === tempId);
    if (!pending || pending.retryCount >= this.MAX_RETRY) return;

    this.isSendingMessage = true;
    this.lastSentTimestamp = Date.now();
    this.messages.update((msgs) =>
      msgs.map((m) =>
        m.tempId === tempId ? { ...m, sending: true, failed: false } : m
      )
    );
    this.pendingTempIds.set(tempId, true);

    const formData = new FormData();
    formData.append('receiver_id', pending.receiverId.toString());
    if (pending.content) formData.append('message', pending.content);
    pending.files?.forEach((f: FilePreview, i: number) =>
      formData.append(`files[${i}]`, f.file)
    );

    this.chatService.sendMessage(formData).subscribe({
      next: (res) => {
        const newMsg = res.data?.message || res.data;
        const newMsgId = newMsg?.id;
        if (newMsgId) this.serverMessageIds.add(newMsgId);
        this.messages.update((msgs) =>
          msgs.map((m) => {
            if (m.tempId === tempId) {
              const serverFiles = this.normalizeFiles(newMsg.files);
              const localFiles = m.files || [];
              const mergedFiles = localFiles.map((lf, idx) => {
                const sf = serverFiles[idx];
                return sf
                  ? {
                      ...lf,
                      id: sf.id || lf.id,
                      path: lf.path?.startsWith('data:')
                        ? lf.path
                        : sf.path || lf.path,
                    }
                  : lf;
              });
              return {
                ...m,
                id: newMsgId || m.id,
                created_at: newMsg.created_at || m.created_at,
                is_seen: newMsg.is_seen ?? m.is_seen,
                files: mergedFiles.length > 0 ? mergedFiles : serverFiles,
                sending: false,
                failed: false,
              };
            }
            return m;
          })
        );
        this.pendingTempIds.delete(tempId);
        this.pendingMessages.update((p) =>
          p.filter((x) => x.tempId !== tempId)
        );
        setTimeout(() => {
          this.isSendingMessage = false;
        }, 500);
        this.cdr.detectChanges();
      },
      error: () => {
        this.isSendingMessage = false;
        this.messages.update((msgs) =>
          msgs.map((m) =>
            m.tempId === tempId ? { ...m, sending: false, failed: true } : m
          )
        );
        this.pendingTempIds.delete(tempId);
        this.pendingMessages.update((p) =>
          p.map((x) =>
            x.tempId === tempId ? { ...x, retryCount: x.retryCount + 1 } : x
          )
        );
        this.cdr.detectChanges();
      },
    });
  }

  deleteFailedMessage(tempId: string): void {
    this.messages.update((msgs) => msgs.filter((m) => m.tempId !== tempId));
    this.pendingMessages.update((p) => p.filter((x) => x.tempId !== tempId));
    this.pendingTempIds.delete(tempId);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    const files = Array.from(input.files);
    const previews: FilePreview[] = [];
    for (const file of files)
      previews.push(await this.chatService.createFilePreview(file));
    this.selectedFiles.update((current) => [...current, ...previews]);
    input.value = '';
  }

  removeFile(index: number): void {
    this.selectedFiles.update((files) => files.filter((_, i) => i !== index));
  }
  openFileSelector(): void {
    this.fileInput?.nativeElement?.click();
  }

  createMessageWithUniqueKey(msg: any): Message {
    this.messageCounter++;
    const sender = msg.sender || { id: msg.sender_id };
    const receiver = msg.receiver || { id: msg.receiver_id };

    // Déterminer le type de message - chercher l'URL dans tous les champs possibles
    const voiceUrl =
      msg.voice ||
      msg.voice_url ||
      msg.audio ||
      msg.audio_url ||
      msg.voice_path ||
      msg.audio_path ||
      msg.file ||
      msg.url ||
      msg.media ||
      msg.media_url ||
      msg.path;
    const hasVoice = voiceUrl || msg.type === 'voice';
    const msgType = msg.type || (hasVoice ? 'voice' : 'text');

    return {
      id: msg.id || 0,
      message: msg.message || '',
      created_at: msg.created_at || new Date().toISOString(),
      is_seen: msg.is_seen ?? 0,
      sender,
      receiver,
      files: this.normalizeFiles(msg.files),
      tempId: msg.tempId,
      uniqueKey:
        msg.tempId || `msg_${msg.id}_${this.messageCounter}_${Date.now()}`,
      type: msgType,
      voice: voiceUrl,
      voice_duration: msg.voice_duration || msg.duration,
    };
  }

  private normalizeFiles(files: any[]): any[] {
    if (!files || !Array.isArray(files)) return [];
    return files.map((f: any) => ({
      id: f.id,
      filename: f.filename || f.file?.split('/').pop() || 'Fichier',
      path: f.path || f.file,
      type: f.type || this.getFileTypeFromPath(f.file || f.path),
    }));
  }

  private getFileTypeFromPath(path: string): string {
    if (!path) return 'application/octet-stream';
    const ext = path.split('.').pop()?.toLowerCase();
    const mimeTypes: { [key: string]: string } = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      pdf: 'application/pdf',
      webm: 'audio/webm',
      mp3: 'audio/mpeg',
      ogg: 'audio/ogg',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
    };
    return mimeTypes[ext || ''] || 'application/octet-stream';
  }

  private updateUserUnreadCount(
    senderId: number,
    isCurrentConversation: boolean
  ): void {
    if (isCurrentConversation) return;
    this.users.update((users) =>
      users.map((u) =>
        u.id === senderId
          ? { ...u, unread_messages: (u.unread_messages || 0) + 1 }
          : u
      )
    );
  }

  private updateUserLastMessage(message: Message): void {
    const senderId = message.sender?.id;
    const receiverId = message.receiver?.id;
    const userId = senderId === this.currentUserId ? receiverId : senderId;
    if (userId)
      this.users.update((users) =>
        users.map((u) =>
          u.id === userId ? { ...u, last_message: message } : u
        )
      );
  }

  scrollToBottom(): void {
    setTimeout(() => {
      if (this.messagesContainer) {
        const container = this.messagesContainer.nativeElement;
        container.scrollTop = container.scrollHeight;
      }
    }, 50);
  }

  parseDate(dateStr: string | undefined): Date | null {
    if (!dateStr) return null;
    let normalized = dateStr.replace(' ', 'T');
    if (/^\d{2}-\d{2}-\d{4}/.test(dateStr)) {
      const [datePart, timePart] = dateStr.split(' ');
      const [day, month, year] = datePart.split('-');
      normalized = `${year}-${month}-${day}T${timePart || '00:00:00'}`;
    }
    const date = new Date(normalized);
    return isNaN(date.getTime()) ? null : date;
  }

  formatDateForApi(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
      date.getDate()
    )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
      date.getSeconds()
    )}`;
  }

  getInitials(user: User): string {
    if (!user?.name) return '??';
    const parts = user.name.trim().split(' ').filter(Boolean);
    if (parts.length >= 2)
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    return user.name.substring(0, 2).toUpperCase();
  }

  getLastSeenText(user: User): string {
    if (user.is_online) return 'En ligne';
    const lastSeen = this.parseDate(user.last_seen);
    if (!lastSeen) return 'Hors ligne';
    const diff = Date.now() - lastSeen.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (minutes < 1) return "Vu à l'instant";
    if (minutes < 60) return `Vu il y a ${minutes} min`;
    if (hours < 24) return `Vu il y a ${hours}h`;
    return `Vu il y a ${days}j`;
  }

  formatTime(dateStr: string): string {
    const date = this.parseDate(dateStr);
    return date
      ? date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : '';
  }

  formatDate(dateStr: string): string {
    const date = this.parseDate(dateStr);
    if (!date) return '';
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString())
      return this.formatTime(dateStr);
    if (date.toDateString() === yesterday.toDateString()) return 'Hier';
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
    });
  }

  getMessageDateLabel(dateStr: string): string {
    const date = this.parseDate(dateStr);
    if (!date) return "Aujourd'hui";
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
    if (date.toDateString() === yesterday.toDateString()) return 'Hier';
    return date.toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }

  isMyMessage(message: Message): boolean {
    return message.sender?.id === this.currentUserId;
  }
  isMessageRead(message: Message): boolean {
    return message.is_seen === 1;
  }
  isImage(file: any): boolean {
    const type = file?.type || '';
    const filename = file?.filename || file?.path || '';
    return (
      type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(filename)
    );
  }
  onKeyPress(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // AUDIO RECORDING
  // ═══════════════════════════════════════════════════════════════════════
  async startRecording(): Promise<void> {
    try {
      await this.audioRecorder.startRecording();
      this.isRecording.set(true);
      this.recordingDuration.set(0);

      this.recordingInterval = setInterval(() => {
        this.recordingDuration.update((d) => d + 1);
      }, 1000);
    } catch (error) {
      // Erreur microphone - ignorer silencieusement
    }
  }

  async stopRecording(): Promise<void> {
    clearInterval(this.recordingInterval);
    this.audioBlob = await this.audioRecorder.stopRecording();
    this.isRecording.set(false);
    this.sendVoiceMessage();
  }

  cancelRecording(): void {
    clearInterval(this.recordingInterval);
    this.audioRecorder.cancelRecording();
    this.isRecording.set(false);
    this.recordingDuration.set(0);
    this.audioBlob = null;
  }

  formatRecordingDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  }

  private sendVoiceMessage(): void {
    const selected = this.selectedUser();
    if (!this.audioBlob || !selected) {
      this.audioBlob = null;
      this.recordingDuration.set(0);
      return;
    }

    this.isSendingMessage = true;
    this.lastSentTimestamp = Date.now();

    const tempId = this.chatService.generateTempId();
    this.messageCounter++;
    this.pendingTempIds.set(tempId, true);

    const duration = this.recordingDuration();

    const tempMessage: Message = {
      id: 0,
      tempId,
      sender: { ...this.infoUser, id: this.currentUserId },
      receiver: selected,
      message: '',
      created_at: this.formatDateForApi(new Date()),
      is_seen: 0,
      sending: true,
      uniqueKey: tempId,
      type: 'voice',
      voice_duration: duration,
    };

    this.messages.update((msgs) => [...msgs, tempMessage]);
    this.scrollToBottom();

    const formData = new FormData();
    formData.append('receiver_id', selected.id.toString());
    const ext = this.audioRecorder.getFileExtension();
    formData.append('voice', this.audioBlob, `voice_message.${ext}`);
    formData.append('voice_duration', duration.toString());

    this.isSending.set(true);

    this.chatService.sendMessage(formData).subscribe({
      next: (res) => {
        this.isSending.set(false);
        const newMsg = res.data?.message || res.data;
        const newMsgId = newMsg?.id;
        if (newMsgId) this.serverMessageIds.add(newMsgId);

        this.messages.update((msgs) =>
          msgs.map((m) => {
            if (m.tempId === tempId) {
              return {
                ...m,
                id: newMsgId || m.id,
                created_at: newMsg.created_at || m.created_at,
                is_seen: newMsg.is_seen ?? m.is_seen,
                voice: newMsg.voice,
                voice_duration: newMsg.voice_duration || duration,
                type: 'voice',
                sending: false,
                failed: false,
              };
            }
            return m;
          })
        );

        this.pendingTempIds.delete(tempId);
        this.updateUserLastMessage(this.createMessageWithUniqueKey(newMsg));
        this.cdr.detectChanges();
        setTimeout(() => {
          this.isSendingMessage = false;
        }, 500);
      },
      error: () => {
        this.isSending.set(false);
        this.isSendingMessage = false;
        this.messages.update((msgs) =>
          msgs.map((m) =>
            m.tempId === tempId ? { ...m, sending: false, failed: true } : m
          )
        );
        this.pendingTempIds.delete(tempId);
        this.cdr.detectChanges();
      },
    });

    this.audioBlob = null;
    this.recordingDuration.set(0);
  }

  isVoiceMessage(message: Message): boolean {
    return message.type === 'voice';
  }

  formatVoiceDuration(seconds: number | undefined): string {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * Construit une URL complète à partir d'un chemin relatif
   * Le BASE_URL est de la forme http://192.168.1.182:9000/api/
   * Pour les fichiers storage, on a besoin de http://192.168.1.182:9000/storage/...
   */
  private buildFullUrl(relativePath: string): string {
    if (!relativePath) return '';

    // Si c'est déjà une URL complète, la retourner telle quelle
    if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
      return relativePath;
    }

    // Si c'est une data URL (blob), la retourner telle quelle
    if (relativePath.startsWith('data:') || relativePath.startsWith('blob:')) {
      return relativePath;
    }

    // Extraire le domaine de BASE_URL (sans /api/)
    // BASE_URL = http://192.168.1.182:9000/api/
    // On veut: http://192.168.1.182:9000
    const baseWithoutApi = BASE_URL.replace(/\/api\/?$/, '');

    // Construire l'URL complète
    const cleanPath = relativePath.startsWith('/') ? relativePath : '/' + relativePath;
    return baseWithoutApi + cleanPath;
  }

  playVoice(message: Message): void {
    const messageKey = message.uniqueKey || message.id;

    // Si c'est le même message en cours de lecture, on toggle pause/play
    if (this.currentPlayingMessageId === messageKey && this.currentAudio) {
      if (message.isPlaying) {
        this.currentAudio.pause();
        this.updateMessagePlayState(messageKey, false);
      } else {
        this.currentAudio.play();
        this.updateMessagePlayState(messageKey, true);
      }
      return;
    }

    // Arrêter l'audio précédent s'il existe
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
      if (this.currentPlayingMessageId) {
        this.updateMessagePlayState(this.currentPlayingMessageId, false, 0);
      }
    }

    // Créer un nouvel audio - vérifier voice ou chercher dans files
    let audioUrl = message.voice;

    // Si pas de voice direct, chercher dans les fichiers audio
    if (!audioUrl && message.files?.length) {
      const audioFile = message.files.find(
        (f) =>
          f.type?.startsWith('audio/') ||
          /\.(webm|mp3|ogg|wav|m4a)$/i.test(f.path || f.filename || '')
      );
      if (audioFile) {
        audioUrl = audioFile.path;
      }
    }

    // Chercher aussi dans le premier fichier si c'est un message vocal
    if (!audioUrl && message.type === 'voice' && message.files?.length) {
      audioUrl = message.files[0]?.path;
    }

    if (!audioUrl) {
      return;
    }

    // Construire l'URL complète si c'est un chemin relatif
    audioUrl = this.buildFullUrl(audioUrl);

    this.currentAudio = new Audio(audioUrl);
    this.currentPlayingMessageId = messageKey;

    this.currentAudio.onloadedmetadata = () => {};

    this.currentAudio.onplay = () => {
      this.updateMessagePlayState(messageKey, true);
    };

    this.currentAudio.onpause = () => {
      this.updateMessagePlayState(messageKey, false);
    };

    this.currentAudio.ontimeupdate = () => {
      if (this.currentAudio) {
        const duration = message.voice_duration || this.currentAudio.duration;
        if (duration) {
          const progress = (this.currentAudio.currentTime / duration) * 100;
          this.updateMessagePlayProgress(messageKey, progress);
        }
      }
    };

    this.currentAudio.onended = () => {
      this.updateMessagePlayState(messageKey, false, 0);
      this.currentAudio = null;
      this.currentPlayingMessageId = null;
    };

    this.currentAudio.onerror = () => {
      this.updateMessagePlayState(messageKey, false, 0);
      this.currentAudio = null;
      this.currentPlayingMessageId = null;
    };

    this.currentAudio.play().catch(() => {});
  }

  private updateMessagePlayState(
    messageKey: number | string,
    isPlaying: boolean,
    progress?: number
  ): void {
    this.messages.update((msgs) =>
      msgs.map((m) => {
        const key = m.uniqueKey || m.id;
        if (key === messageKey) {
          return {
            ...m,
            isPlaying,
            playProgress: progress !== undefined ? progress : m.playProgress,
          };
        }
        return m;
      })
    );
    this.cdr.detectChanges();
  }

  private updateMessagePlayProgress(
    messageKey: number | string,
    progress: number
  ): void {
    this.messages.update((msgs) =>
      msgs.map((m) => {
        const key = m.uniqueKey || m.id;
        if (key === messageKey) {
          return { ...m, playProgress: progress };
        }
        return m;
      })
    );
  }
  formatFileSize(bytes: number): string {
    return this.chatService.formatFileSize(bytes);
  }
  openImagePreview(url: string): void {
    window.open(url, '_blank');
  }

  openFilePreview(file: any, messageFiles?: any[]): void {
    this.previewFile.set(file);
    this.pdfZoom.set(100);
    if (messageFiles && messageFiles.length > 1) {
      this.previewFiles.set(messageFiles);
      this.previewIndex.set(
        messageFiles.findIndex((f) => f.id === file.id) || 0
      );
    } else {
      this.previewFiles.set([file]);
      this.previewIndex.set(0);
    }
    this.previewOpen.set(true);
    document.body.style.overflow = 'hidden';
  }

  closePreview(): void {
    this.previewOpen.set(false);
    this.previewFile.set(null);
    this.previewFiles.set([]);
    document.body.style.overflow = '';
  }

  prevPreview(): void {
    const files = this.previewFiles();
    const currentIndex = this.previewIndex();
    if (currentIndex > 0) {
      this.previewIndex.set(currentIndex - 1);
      this.previewFile.set(files[currentIndex - 1]);
      this.pdfZoom.set(100);
    }
  }

  nextPreview(): void {
    const files = this.previewFiles();
    const currentIndex = this.previewIndex();
    if (currentIndex < files.length - 1) {
      this.previewIndex.set(currentIndex + 1);
      this.previewFile.set(files[currentIndex + 1]);
      this.pdfZoom.set(100);
    }
  }

  downloadFile(file: any): void {
    const link = document.createElement('a');
    link.href = file.path;
    link.download = file.filename || 'fichier';
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  isPdf(file: any): boolean {
    const type = file?.type || '';
    const filename = file?.filename || file?.path || '';
    return type === 'application/pdf' || /\.pdf$/i.test(filename);
  }

  isPreviewableFile(file: any): boolean {
    return this.isImage(file) || this.isPdf(file);
  }
  zoomIn(): void {
    const current = this.pdfZoom();
    if (current < 200) this.pdfZoom.set(current + 25);
  }
  zoomOut(): void {
    const current = this.pdfZoom();
    if (current > 50) this.pdfZoom.set(current - 25);
  }

  onPreviewKeydown(event: KeyboardEvent): void {
    if (!this.previewOpen()) return;
    switch (event.key) {
      case 'Escape':
        this.closePreview();
        break;
      case 'ArrowLeft':
        this.prevPreview();
        break;
      case 'ArrowRight':
        this.nextPreview();
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // BROADCAST MODE - Envoi groupé à plusieurs utilisateurs
  // ═══════════════════════════════════════════════════════════════════════

  toggleBroadcastMode(): void {
    const newMode = !this.isBroadcastMode();
    this.isBroadcastMode.set(newMode);
    if (!newMode) {
      this.selectedUsersForBroadcast.set(new Set());
      this.broadcastProgress.set({ total: 0, sent: 0, failed: 0 });
    }
    // Désélectionner l'utilisateur actuel en mode broadcast
    if (newMode) {
      this.selectedUser.set(null);
      this.messages.set([]);
    }
  }

  toggleUserForBroadcast(userId: number): void {
    const current = new Set(this.selectedUsersForBroadcast());
    if (current.has(userId)) {
      current.delete(userId);
    } else {
      current.add(userId);
    }
    this.selectedUsersForBroadcast.set(current);
  }

  isUserSelectedForBroadcast(userId: number): boolean {
    return this.selectedUsersForBroadcast().has(userId);
  }

  selectAllUsersForBroadcast(): void {
    const allUserIds = new Set(this.filteredUsers().map((u) => u.id));
    this.selectedUsersForBroadcast.set(allUserIds);
  }

  deselectAllUsersForBroadcast(): void {
    this.selectedUsersForBroadcast.set(new Set());
  }

  async sendBroadcastMessage(): Promise<void> {
    const content = this.newMessage().trim();
    const files = this.selectedFiles();
    const selectedUsers = Array.from(this.selectedUsersForBroadcast());

    if ((!content && files.length === 0) || selectedUsers.length === 0) {
      return;
    }

    this.isBroadcasting.set(true);
    this.broadcastProgress.set({
      total: selectedUsers.length,
      sent: 0,
      failed: 0,
    });

    const messageContent = content;
    const messageFiles = [...files];
    this.newMessage.set('');
    this.selectedFiles.set([]);

    // Envoyer les messages séquentiellement avec un délai pour ne pas surcharger l'API
    for (let i = 0; i < selectedUsers.length; i++) {
      const userId = selectedUsers[i];
      try {
        await this.sendMessageToUser(userId, messageContent, messageFiles);
        this.broadcastProgress.update((p) => ({ ...p, sent: p.sent + 1 }));
      } catch (error) {
        console.error(`Erreur envoi à l'utilisateur ${userId}:`, error);
        this.broadcastProgress.update((p) => ({ ...p, failed: p.failed + 1 }));
      }
      // Petit délai entre chaque envoi (200ms) pour ne pas surcharger l'API
      if (i < selectedUsers.length - 1) {
        await this.delay(200);
      }
      this.cdr.detectChanges();
    }

    this.isBroadcasting.set(false);

    // Notification de fin
    const progress = this.broadcastProgress();
    if (progress.failed === 0) {
      this.showBroadcastToast(
        `Message envoyé à ${progress.sent} utilisateur(s)`
      );
    } else {
      this.showBroadcastToast(
        `Envoyé: ${progress.sent}, Échoué: ${progress.failed}`
      );
    }

    // Reset après un délai
    setTimeout(() => {
      this.toggleBroadcastMode();
    }, 2000);
  }

  private sendMessageToUser(
    userId: number,
    content: string,
    files: FilePreview[]
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('receiver_id', userId.toString());
      if (content) formData.append('message', content);
      files.forEach((f, i) => formData.append(`files[${i}]`, f.file));

      this.chatService.sendMessage(formData).subscribe({
        next: () => resolve(),
        error: (err) => reject(err),
      });
    });
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private showBroadcastToast(message: string): void {
    // Utiliser une notification simple
    const toast: Toast = {
      id: `broadcast_${Date.now()}`,
      user: { id: 0, name: 'Diffusion', email: '', is_online: 1 } as User,
      message,
      timestamp: new Date(),
    };
    this.toasts.update((toasts) =>
      [toast, ...toasts].slice(0, this.MAX_TOASTS)
    );
    setTimeout(() => this.dismissToast(toast.id), this.TOAST_DURATION);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SHARE MODE - Partager un message existant
  // ═══════════════════════════════════════════════════════════════════════

  openShareModal(message: Message): void {
    this.messageToShare.set(message);
    this.isShareMode.set(true);
    this.selectedUsersForShare.set(new Set());
    this.shareProgress.set({ total: 0, sent: 0, failed: 0 });
  }

  closeShareModal(): void {
    this.isShareMode.set(false);
    this.messageToShare.set(null);
    this.selectedUsersForShare.set(new Set());
    this.shareProgress.set({ total: 0, sent: 0, failed: 0 });
  }

  toggleUserForShare(userId: number): void {
    const current = new Set(this.selectedUsersForShare());
    if (current.has(userId)) {
      current.delete(userId);
    } else {
      current.add(userId);
    }
    this.selectedUsersForShare.set(current);
  }

  isUserSelectedForShare(userId: number): boolean {
    return this.selectedUsersForShare().has(userId);
  }

  selectAllUsersForShare(): void {
    // Exclure l'expéditeur original et le destinataire original
    const message = this.messageToShare();
    const excludeIds = new Set<number>();
    if (message?.sender?.id) excludeIds.add(message.sender.id);
    if (message?.receiver?.id) excludeIds.add(message.receiver.id);
    if (this.currentUserId) excludeIds.add(this.currentUserId);

    const allUserIds = new Set(
      this.users()
        .filter((u) => !excludeIds.has(u.id))
        .map((u) => u.id)
    );
    this.selectedUsersForShare.set(allUserIds);
  }

  deselectAllUsersForShare(): void {
    this.selectedUsersForShare.set(new Set());
  }

  async shareMessage(): Promise<void> {
    const message = this.messageToShare();
    const selectedUsers = Array.from(this.selectedUsersForShare());

    if (!message || selectedUsers.length === 0) {
      return;
    }

    this.isSharing.set(true);
    this.shareProgress.set({ total: selectedUsers.length, sent: 0, failed: 0 });

    // Préparer le contenu à partager
    let shareContent = '';
    if (message.message) {
      shareContent = `📤 Message transféré:\n${message.message}`;
    }
    if (message.type === 'voice') {
      shareContent = '📤 Message vocal transféré';
    }

    // Pour les fichiers, on ne peut pas les re-télécharger facilement
    // On partage juste le texte avec une mention du fichier
    if (message.files && message.files.length > 0 && !message.message) {
      const fileNames = message.files.map((f) => f.filename).join(', ');
      shareContent = `📤 Fichier(s) transféré(s): ${fileNames}`;
    }

    // Envoyer aux utilisateurs sélectionnés
    for (let i = 0; i < selectedUsers.length; i++) {
      const userId = selectedUsers[i];
      try {
        await this.sendMessageToUser(userId, shareContent, []);
        this.shareProgress.update((p) => ({ ...p, sent: p.sent + 1 }));
      } catch (error) {
        console.error(`Erreur partage à l'utilisateur ${userId}:`, error);
        this.shareProgress.update((p) => ({ ...p, failed: p.failed + 1 }));
      }
      // Délai entre chaque envoi
      if (i < selectedUsers.length - 1) {
        await this.delay(200);
      }
      this.cdr.detectChanges();
    }

    this.isSharing.set(false);

    // Notification de fin
    const progress = this.shareProgress();
    if (progress.failed === 0) {
      this.showBroadcastToast(
        `Message partagé avec ${progress.sent} utilisateur(s)`
      );
    } else {
      this.showBroadcastToast(
        `Partagé: ${progress.sent}, Échoué: ${progress.failed}`
      );
    }

    // Fermer le modal après un délai
    setTimeout(() => {
      this.closeShareModal();
    }, 1500);
  }

  // Obtenir les utilisateurs disponibles pour le partage (exclure l'expéditeur/destinataire)
  getUsersForShare(): User[] {
    const message = this.messageToShare();
    const excludeIds = new Set<number>();
    if (message?.sender?.id) excludeIds.add(message.sender.id);
    if (message?.receiver?.id) excludeIds.add(message.receiver.id);

    return this.users().filter((u) => !excludeIds.has(u.id));
  }

  // Obtenir un utilisateur par son ID
  getUserById(userId: number): User | undefined {
    return this.users().find(u => u.id === userId);
  }

  // Copier le message dans le presse-papier
  copyMessageToClipboard(message: Message): void {
    let textToCopy = message.message || '';

    if (message.type === 'voice') {
      textToCopy = '[Message vocal]';
    }

    if (message.files && message.files.length > 0) {
      const fileNames = message.files.map(f => f.filename).join(', ');
      textToCopy = textToCopy ? `${textToCopy}\n[Fichiers: ${fileNames}]` : `[Fichiers: ${fileNames}]`;
    }

    navigator.clipboard.writeText(textToCopy).then(() => {
      this.showBroadcastToast('Message copié !');
    }).catch(() => {
      this.showBroadcastToast('Erreur lors de la copie');
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // EMOJI PICKER
  // ═══════════════════════════════════════════════════════════════════════
  toggleEmojiPicker(): void {
    this.showEmojiPicker.update(v => !v);
  }

  closeEmojiPicker(): void {
    this.showEmojiPicker.set(false);
  }

  selectEmoji(emoji: string): void {
    this.newMessage.update(msg => msg + emoji);
    // Garder le picker ouvert pour ajouter plusieurs emojis
  }

  selectEmojiCategory(index: number): void {
    this.selectedEmojiCategory.set(index);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // LOCK SCREEN SYSTEM
  // ═══════════════════════════════════════════════════════════════════════

  initializeLockScreen(): void {
    const savedCode = localStorage.getItem(this.LOCK_CODE_KEY);
    const wasLocked = localStorage.getItem(this.LOCK_STATE_KEY);

    if (savedCode) {
      this.lockCode.set(savedCode);
      // Si l'utilisateur avait verrouillé, afficher l'overlay au retour
      if (wasLocked === 'true') {
        this.isLocked.set(true);
        this.showLockOverlay.set(true);
      }
      this.isSettingNewCode.set(false);
    } else {
      // Pas de code défini - ne pas afficher l'overlay par défaut
      this.isLocked.set(false);
      this.showLockOverlay.set(false);
    }
  }

  // Ouvrir l'overlay pour définir ou saisir le code
  openLockScreen(): void {
    const savedCode = localStorage.getItem(this.LOCK_CODE_KEY);

    if (savedCode) {
      // Code existe - demander de le saisir pour verrouiller
      this.lockCode.set(savedCode);
      this.isSettingNewCode.set(false);
    } else {
      // Pas de code - demander d'en créer un
      this.isSettingNewCode.set(true);
      this.newCodeStep.set(1);
    }

    this.showLockOverlay.set(true);
    this.lockCodeInput.set('');
    this.lockError.set('');
  }

  // Fermer l'overlay sans verrouiller
  closeLockOverlay(): void {
    if (!this.isLocked()) {
      this.showLockOverlay.set(false);
      this.lockCodeInput.set('');
      this.lockError.set('');
      this.isSettingNewCode.set(false);
      this.newCodeStep.set(1);
      this.tempNewCode.set('');
    }
  }

  onLockCodeKeyPress(digit: string): void {
    if (this.lockCodeInput().length >= 4) return;

    const newValue = this.lockCodeInput() + digit;
    this.lockCodeInput.set(newValue);
    this.lockError.set('');

    // Vérification automatique quand 4 chiffres sont entrés
    if (newValue.length === 4) {
      setTimeout(() => this.validateLockCode(), 150);
    }
  }

  onLockCodeBackspace(): void {
    const current = this.lockCodeInput();
    if (current.length > 0) {
      this.lockCodeInput.set(current.slice(0, -1));
      this.lockError.set('');
    }
  }

  clearLockCode(): void {
    this.lockCodeInput.set('');
    this.lockError.set('');
  }

  validateLockCode(): void {
    const enteredCode = this.lockCodeInput();

    if (this.isSettingNewCode()) {
      if (this.newCodeStep() === 1) {
        // Première étape : sauvegarder le code temporaire
        this.tempNewCode.set(enteredCode);
        this.lockCodeInput.set('');
        this.newCodeStep.set(2);
      } else {
        // Deuxième étape : confirmer le code
        if (enteredCode === this.tempNewCode()) {
          // Codes correspondent - sauvegarder et verrouiller
          localStorage.setItem(this.LOCK_CODE_KEY, enteredCode);
          localStorage.setItem(this.LOCK_STATE_KEY, 'true');
          this.lockCode.set(enteredCode);
          this.isLocked.set(true);
          this.isSettingNewCode.set(false);
          this.lockCodeInput.set('');
          this.tempNewCode.set('');
          this.newCodeStep.set(1);
          this.showBroadcastToast('Conversation verrouillée !');
        } else {
          // Codes ne correspondent pas
          this.lockError.set('Les codes ne correspondent pas');
          this.lockCodeInput.set('');
          this.newCodeStep.set(1);
          this.tempNewCode.set('');
          this.shakeInput();
        }
      }
    } else if (this.isLocked()) {
      // Mode déverrouillage
      if (enteredCode === this.lockCode()) {
        // Code correct - déverrouiller
        localStorage.setItem(this.LOCK_STATE_KEY, 'false');
        this.isLocked.set(false);
        this.showLockOverlay.set(false);
        this.lockCodeInput.set('');
        this.lockError.set('');
        this.showBroadcastToast('Conversation déverrouillée !');
      } else {
        // Code incorrect
        this.lockError.set('Code incorrect');
        this.lockCodeInput.set('');
        this.shakeInput();
      }
    } else {
      // Mode verrouillage (code existe, on vérifie avant de verrouiller)
      if (enteredCode === this.lockCode()) {
        // Code correct - verrouiller
        localStorage.setItem(this.LOCK_STATE_KEY, 'true');
        this.isLocked.set(true);
        this.lockCodeInput.set('');
        this.lockError.set('');
        this.showBroadcastToast('Conversation verrouillée !');
      } else {
        // Code incorrect
        this.lockError.set('Code incorrect');
        this.lockCodeInput.set('');
        this.shakeInput();
      }
    }
  }

  private shakeInput(): void {
    const lockContainer = document.querySelector('.lock-code-display');
    if (lockContainer) {
      lockContainer.classList.add('shake');
      setTimeout(() => lockContainer.classList.remove('shake'), 500);
    }
  }

  lockMessages(): void {
    this.openLockScreen();
  }

  // Déconnexion - nettoyer le localStorage
  disconnectAndClearLock(): void {
    localStorage.removeItem(this.LOCK_CODE_KEY);
    localStorage.removeItem(this.LOCK_STATE_KEY);
    this.lockCode.set('');
    this.isLocked.set(false);
    this.showLockOverlay.set(false);
    this.isSettingNewCode.set(false);
    this.lockCodeInput.set('');
    this.tempNewCode.set('');
    this.lockError.set('');
    this.showBroadcastToast('Verrouillage désactivé');
  }

  changeCode(): void {
    this.isSettingNewCode.set(true);
    this.newCodeStep.set(1);
    this.lockCodeInput.set('');
    this.tempNewCode.set('');
    this.lockError.set('');
    this.showLockOverlay.set(true);
  }

  hasLockCode(): boolean {
    return !!localStorage.getItem(this.LOCK_CODE_KEY);
  }

  getLockTitle(): string {
    if (this.isSettingNewCode()) {
      return this.newCodeStep() === 1 ? 'Créer un code PIN' : 'Confirmer le code';
    }
    if (this.isLocked()) {
      return 'Conversation verrouillée';
    }
    return 'Verrouiller la conversation';
  }

  getLockSubtitle(): string {
    if (this.isSettingNewCode()) {
      return this.newCodeStep() === 1
        ? 'Créez un code à 4 chiffres'
        : 'Confirmez votre code';
    }
    if (this.isLocked()) {
      return 'Entrez votre code PIN pour déverrouiller';
    }
    return 'Entrez votre code PIN pour verrouiller';
  }
}
