import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Injectable({ providedIn: 'root' })
export class AuthChatService {
  private publicService = inject(PublicServiceService);

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  getCurrentUserId(): number | null {
    const user = this.getCurrentUser();
    return user?.id || null;
  }

  getCurrentUser(): any | null {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
    return null;
  }

  loadUserInfo(): Observable<any> {
    return this.publicService.getall('auth', 'users/auth');
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }
}
