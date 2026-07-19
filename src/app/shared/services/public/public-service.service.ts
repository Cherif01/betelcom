import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { BASE_URL } from '../../../config';

interface CacheEntry {
  data: any;
  timestamp: number;
  ttl: number;
}

@Injectable({ providedIn: 'root' })
export class PublicServiceService {
  // Préfixe pour les clés de cache dans sessionStorage
  private readonly CACHE_PREFIX = 'sgrh_cache_';

  // TTL par défaut: 30 minutes (données persistent jusqu'à refresh/logout)
  private defaultTTL = 1800000;

  // TTL court pour données dynamiques: 5 minutes
  private shortTTL = 300000;

  constructor(private http: HttpClient) {}

  private buildHeaders(skipLoader: boolean = false): { [key: string]: string } {
    return skipLoader ? { 'skip-loader': 'true' } : {};
  }

  private buildParams(queryParams?: any): HttpParams {
    let params = new HttpParams();
    if (queryParams) {
      Object.keys(queryParams).forEach((key) => {
        if (queryParams[key] !== null && queryParams[key] !== undefined) {
          params = params.append(key, queryParams[key]);
        }
      });
    }
    return params;
  }

  // ==================== CACHE METHODS (sessionStorage) ====================

  private getCacheKey(api: string, suffixUrl: string, queryParams?: any): string {
    const paramsStr = queryParams ? JSON.stringify(queryParams) : '';
    return `${this.CACHE_PREFIX}${api}/${suffixUrl}${paramsStr}`;
  }

  private getFromCache(key: string): any | null {
    try {
      const stored = sessionStorage.getItem(key);
      if (stored) {
        const entry: CacheEntry = JSON.parse(stored);
        const now = Date.now();
        if (now - entry.timestamp < entry.ttl) {
          return entry.data;
        }
        // Cache expiré, supprimer
        sessionStorage.removeItem(key);
      }
    } catch (e) {
      console.warn('Erreur lecture cache:', e);
    }
    return null;
  }

  private setCache(key: string, data: any, ttl: number = this.defaultTTL): void {
    try {
      const entry: CacheEntry = {
        data,
        timestamp: Date.now(),
        ttl,
      };
      sessionStorage.setItem(key, JSON.stringify(entry));
    } catch (e) {
      console.warn('Erreur écriture cache:', e);
    }
  }

  // Invalider le cache pour un préfixe (ex: après create/update/delete)
  invalidateCache(prefix?: string): void {
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(this.CACHE_PREFIX)) {
          if (!prefix || key.includes(prefix)) {
            keysToDelete.push(key);
          }
        }
      }
      keysToDelete.forEach(key => sessionStorage.removeItem(key));
    } catch (e) {
      console.warn('Erreur invalidation cache:', e);
    }
  }

  // Invalider un cache spécifique
  invalidateCacheKey(api: string, suffixUrl: string): void {
    const key = this.getCacheKey(api, suffixUrl);
    try {
      sessionStorage.removeItem(key);
    } catch (e) {
      console.warn('Erreur suppression cache:', e);
    }
  }

  // Vider tout le cache (appelé à la déconnexion)
  clearAllCache(): void {
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(this.CACHE_PREFIX)) {
          keysToDelete.push(key);
        }
      }
      keysToDelete.forEach(key => sessionStorage.removeItem(key));
    } catch (e) {
      console.warn('Erreur vidage cache:', e);
    }
  }

  // ==================== API METHODS ====================

  create(
    api: string,
    suffixURL: string,
    data: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.post(`${BASE_URL}${api}/${suffixURL}`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  update(
    api: string,
    suffixUrl: string,
    data: any,
    id: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.post(`${BASE_URL}${api}/${suffixUrl}/${id}/`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  updateByURL(
    api: string,
    suffixURL: string,
    id: number,
    data: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.put(`${BASE_URL}${api}/${suffixURL}/${id}`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  update_(
    api: string,
    suffixUrl: string,
    id: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.put(`${BASE_URL}${api}/${suffixUrl}/${id}/`, id, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  update_4(
    api: string,
    suffixUrl: string,
    body: any,
    id: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.put(`${BASE_URL}${api}/${suffixUrl}/${id}/`, body, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  modificationSansID_user(
    api: string,
    suffixURL: string,
    data: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.put(`${BASE_URL}${api}/${suffixURL}`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  modificationAvecID_user(
    api: string,
    suffixURL: string,
    id: number,
    data: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.put(`${BASE_URL}${api}/${suffixURL}/${id}`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  updateWithFormData(
    api: string,
    suffixURL: string,
    id: number,
    data: FormData,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.post(`${BASE_URL}${api}/${suffixURL}/${id}`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  updateWithFormDataPUT(
    api: string,
    suffixURL: string,
    id: number,
    data: FormData,
    skipLoader: boolean = false
  ): Observable<any> {
    // Laravel ne gère pas bien PUT avec FormData, utiliser POST avec _method
    data.append('_method', 'PUT');
    return this.http.post(`${BASE_URL}${api}/${suffixURL}/${id}`, data, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  // GET ALL avec cache
  getall(
    api: string,
    suffixUrl: string,
    skipLoader: boolean = false,
    queryParams?: any,
    useCache: boolean = true,
    ttl: number = this.defaultTTL
  ): Observable<any> {
    const cacheKey = this.getCacheKey(api, suffixUrl, queryParams);

    // Vérifier le cache si activé
    if (useCache) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return of(cached);
      }
    }

    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}`, {
      headers: this.buildHeaders(skipLoader || useCache),
      params: this.buildParams(queryParams),
    }).pipe(
      tap((data) => {
        if (useCache) {
          this.setCache(cacheKey, data, ttl);
        }
      })
    );
  }

  // GET ALL sans cache (force refresh)
  getallFresh(
    api: string,
    suffixUrl: string,
    skipLoader: boolean = false,
    queryParams?: any
  ): Observable<any> {
    const cacheKey = this.getCacheKey(api, suffixUrl, queryParams);
    try {
      sessionStorage.removeItem(cacheKey);
    } catch (e) {}

    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}`, {
      headers: this.buildHeaders(skipLoader),
      params: this.buildParams(queryParams),
    }).pipe(
      tap((data) => this.setCache(cacheKey, data))
    );
  }

  getOne(
    api: string,
    suffixUrl: string,
    skipLoader: boolean = false,
    useCache: boolean = true
  ): Observable<any> {
    const cacheKey = this.getCacheKey(api, suffixUrl);

    if (useCache) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return of(cached);
      }
    }

    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}`, {
      headers: this.buildHeaders(skipLoader || useCache),
    }).pipe(
      tap((data) => {
        if (useCache) {
          this.setCache(cacheKey, data, this.shortTTL);
        }
      })
    );
  }

  getInURL(
    api: string,
    suffixUrl: string,
    id_: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}/${id_}/`, {
      headers: this.buildHeaders(skipLoader),
    });
  }

  getoneParams(
    api: string,
    suffixUrl: string,
    id_: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}/${id_}/`, {
      headers: this.buildHeaders(skipLoader),
      params: this.buildParams({ id: id_ }),
    });
  }

  getWithParams(
    api: string,
    suffixUrl: string,
    queryParams: any,
    skipLoader: boolean = false,
    useCache: boolean = true
  ): Observable<any> {
    const cacheKey = this.getCacheKey(api, suffixUrl, queryParams);

    if (useCache) {
      const cached = this.getFromCache(cacheKey);
      if (cached) {
        return of(cached);
      }
    }

    return this.http.get<any>(`${BASE_URL}${api}/${suffixUrl}`, {
      headers: this.buildHeaders(skipLoader || useCache),
      params: this.buildParams(queryParams),
    }).pipe(
      tap((data) => {
        if (useCache) {
          this.setCache(cacheKey, data);
        }
      })
    );
  }

  getRH_Code(
    api: string,
    suffixUrl: string,
    code: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.get<any[]>(`${BASE_URL}${api}/${suffixUrl}/${code}/`, {
      headers: this.buildHeaders(skipLoader),
      params: this.buildParams({ code }),
    });
  }

  delete(
    api: string,
    suffixUrl: any,
    id: any,
    skipLoader: boolean = false
  ): Observable<boolean> {
    return this.http.delete<boolean>(`${BASE_URL}${api}/${suffixUrl}/${id}/`, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }

  deleteByPost(
    api: string,
    suffixURL: string,
    id: any,
    skipLoader: boolean = false
  ): Observable<any> {
    return this.http.post(`${BASE_URL}${api}/${suffixURL}/${id}`, id, {
      headers: this.buildHeaders(skipLoader),
    }).pipe(
      tap(() => this.invalidateCache(api))
    );
  }
}
