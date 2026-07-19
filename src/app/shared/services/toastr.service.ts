import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  title?: string;
  duration?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ToastrService {
  private toasts$ = new BehaviorSubject<Toast[]>([]);

  toasts = this.toasts$.asObservable();

  private generateId(): string {
    return `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private show(type: Toast['type'], message: string, title?: string, duration: number = 4000): void {
    const toast: Toast = {
      id: this.generateId(),
      type,
      message,
      title,
      duration
    };

    const currentToasts = this.toasts$.value;
    this.toasts$.next([...currentToasts, toast]);

    // Auto-remove after duration
    if (duration > 0) {
      setTimeout(() => {
        this.remove(toast.id);
      }, duration);
    }
  }

  success(message: string, title: string = 'Succès', duration?: number): void {
    this.show('success', message, title, duration);
  }

  error(message: string, title: string = 'Erreur', duration?: number): void {
    this.show('error', message, title, duration || 5000);
  }

  info(message: string, title: string = 'Information', duration?: number): void {
    this.show('info', message, title, duration);
  }

  warning(message: string, title: string = 'Attention', duration?: number): void {
    this.show('warning', message, title, duration);
  }

  remove(id: string): void {
    const currentToasts = this.toasts$.value;
    this.toasts$.next(currentToasts.filter(t => t.id !== id));
  }

  clear(): void {
    this.toasts$.next([]);
  }
}
