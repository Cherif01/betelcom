import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { BASE_URL } from '../../../config';
import { JwtHelperService } from '@auth0/angular-jwt';

@Injectable({
  providedIn: 'root',
})
export class AuthServiceService {
  private jwtHelper = new JwtHelperService();

  httpOptions = {
    headers: new HttpHeaders({
      'Content-Type': 'application/json',
    }),
  };

  constructor(private http: HttpClient, private router: Router) {}

  verifyState() {
    return this.http.get('/settings/verify-state');
  }

  create(api: string, suffixURL: string, data: any): Observable<any> {
    return this.http.post(`${BASE_URL}${api}/${suffixURL}`, data);
  }

  getList(api: string, suffixUrl: string) {
    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}`);
  }

  authBackoffice(api: string, suffixURL: string, data: any): Observable<any> {
    return this.http.post(`${BASE_URL}${api}/${suffixURL}`, data);
  }

  login(api: string, suffixURL: string, data: any): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      etablissement: data.etablissement.toString(),
    });

    const body = {
      telephone: data.telephone,
    };

    return this.http.post(`${BASE_URL}${api}/${suffixURL}`, body, { headers });
  }

  validateOTP(api: string, suffixURL: string, data: any): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      etablissement: localStorage.getItem('codeEcole') ?? [],
    });

    const body = {
      telephone: localStorage.getItem('telSaved'),
      code: data.code,
    };

    return this.http.post(`${BASE_URL}${api}/${suffixURL}`, body, { headers });
  }

  // ✅ Vérifie si token existe et est valide (non expiré)
  isLoggedIn(): boolean {
    const token = localStorage.getItem('token');
    if (!token) return false;
    try {
      if (this.jwtHelper.isTokenExpired(token)) {
        localStorage.removeItem('token');
        return false;
      }
      return true;
    } catch {
      // Token existe mais impossible de vérifier l'expiration → on laisse le serveur décider
      return true;
    }
  }

  // ✅ Décoder le token si besoin
  getDecodedToken(): any {
    const token = this.getToken();
    if (!token) return null;
    return this.jwtHelper.decodeToken(token);
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  logoutUser() {
    localStorage.clear();
    sessionStorage.clear(); // Vider le cache des données
    this.router.navigate(['/auth']);
  }
}
