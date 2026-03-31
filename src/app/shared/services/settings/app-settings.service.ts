import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

/**
 * Interface pour les paramètres de l'application
 */
export interface AppSettings {
  // Entreprise
  companyName: string;
  companyLogo: string;
  companyEmail: string;
  companyWebsite: string;

  // Langue & Format
  defaultLanguage: string;
  timezone: string;
  dateFormat: string;
  currency: string;

  // Horaires de travail
  workStartTime: string;
  workEndTime: string;
  lunchBreakDuration: number;
  lateToleranceMinutes: number;

  // Congés
  annualLeaveDays: number;
  autoApproveLeave: boolean;
  maxLeaveAutoApprove: number;

  // Notifications
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;

  // Sécurité
  sessionTimeout: number;
  twoFactorAuth: boolean;

  // Affichage
  theme: string;
  primaryColor: string;
  tableRowsPerPage: number;

  // Système
  refreshInterval: number;
  maintenanceMode: boolean;
  defaultPhotoUrl: string;
}

/**
 * Service centralisé pour gérer les paramètres de l'application
 * Les paramètres sont chargés depuis localStorage (mis en cache lors du login)
 * et mis à jour via l'API settings/app-settings
 */
@Injectable({
  providedIn: 'root'
})
export class AppSettingsService {
  private readonly STORAGE_KEY = 'app_settings';

  // Valeurs par défaut
  private readonly defaults: AppSettings = {
    // Entreprise
    companyName: 'BETELCOM',
    companyLogo: 'public/logo.png',
    companyEmail: 'contact@betelcom.com',
    companyWebsite: 'www.betelcom.com',

    // Langue & Format
    defaultLanguage: 'fr',
    timezone: 'Africa/Conakry',
    dateFormat: 'dd/MM/yyyy',
    currency: 'GNF',

    // Horaires de travail
    workStartTime: '08:00',
    workEndTime: '17:30',
    lunchBreakDuration: 60,
    lateToleranceMinutes: 15,

    // Congés
    annualLeaveDays: 30,
    autoApproveLeave: false,
    maxLeaveAutoApprove: 2,

    // Notifications
    emailNotifications: true,
    smsNotifications: false,
    pushNotifications: true,

    // Sécurité
    sessionTimeout: 60,
    twoFactorAuth: false,

    // Affichage
    theme: 'light',
    primaryColor: '#f97316',
    tableRowsPerPage: 10,

    // Système
    refreshInterval: 30, // en secondes (converti en ms par getRefreshInterval)
    maintenanceMode: false,
    defaultPhotoUrl: 'https://ui-avatars.com/api/?background=f97316&color=fff&name=User'
  };

  private settingsSubject = new BehaviorSubject<AppSettings>(this.defaults);
  public settings$ = this.settingsSubject.asObservable();

  constructor() {
    this.loadFromStorage();
  }

  /**
   * Charger les paramètres depuis localStorage
   */
  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const apiSettings = JSON.parse(stored);
        const mappedSettings = this.mapApiToSettings(apiSettings);
        this.settingsSubject.next({ ...this.defaults, ...mappedSettings });
      }
    } catch (e) {
      console.warn('Erreur chargement paramètres:', e);
    }
  }

  /**
   * Mapper les paramètres API (cle/valeur) vers l'objet AppSettings
   */
  private mapApiToSettings(apiSettings: Array<{ cle: string; valeur: string }>): Partial<AppSettings> {
    const result: Partial<AppSettings> = {};

    if (!Array.isArray(apiSettings)) return result;

    apiSettings.forEach(setting => {
      const value = this.parseValue(setting.cle, setting.valeur);
      if (value !== undefined) {
        (result as any)[setting.cle] = value;
      }
    });

    return result;
  }

  /**
   * Parser la valeur selon le type de paramètre
   */
  private parseValue(key: string, valeur: string): any {
    // Booléens
    const booleanKeys = [
      'emailNotifications', 'smsNotifications', 'pushNotifications',
      'autoApproveLeave', 'twoFactorAuth', 'maintenanceMode'
    ];
    if (booleanKeys.includes(key)) {
      return valeur === 'true' || valeur === '1';
    }

    // Nombres
    const numberKeys = [
      'lunchBreakDuration', 'lateToleranceMinutes', 'annualLeaveDays',
      'maxLeaveAutoApprove', 'sessionTimeout', 'tableRowsPerPage', 'refreshInterval'
    ];
    if (numberKeys.includes(key)) {
      return parseInt(valeur, 10) || 0;
    }

    // Strings
    return valeur;
  }

  /**
   * Obtenir tous les paramètres actuels
   */
  get settings(): AppSettings {
    return this.settingsSubject.value;
  }

  /**
   * Obtenir une valeur spécifique
   */
  get<K extends keyof AppSettings>(key: K): AppSettings[K] {
    return this.settings[key];
  }

  /**
   * Mettre à jour les paramètres (après sauvegarde API)
   */
  updateSettings(apiSettings: Array<{ cle: string; valeur: string }>): void {
    const mappedSettings = this.mapApiToSettings(apiSettings);
    const newSettings = { ...this.defaults, ...mappedSettings };
    this.settingsSubject.next(newSettings);
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(apiSettings));
  }

  /**
   * Recharger les paramètres depuis le storage
   */
  reload(): void {
    this.loadFromStorage();
  }

  // ============================================
  // HELPERS POUR ACCÈS RAPIDE
  // ============================================

  /**
   * Obtenir le nom de l'entreprise
   */
  getCompanyName(): string {
    return this.get('companyName');
  }

  /**
   * Obtenir la devise
   */
  getCurrency(): string {
    return this.get('currency');
  }

  /**
   * Formater un montant avec la devise
   */
  formatCurrency(amount: number): string {
    const currency = this.getCurrency();
    return `${amount.toLocaleString('fr-FR')} ${currency}`;
  }

  /**
   * Obtenir l'heure de début de travail
   */
  getWorkStartTime(): string {
    return this.get('workStartTime');
  }

  /**
   * Obtenir l'heure de fin de travail
   */
  getWorkEndTime(): string {
    return this.get('workEndTime');
  }

  /**
   * Obtenir l'heure de début en minutes depuis minuit
   */
  getWorkStartMinutes(): number {
    const [hours, minutes] = this.getWorkStartTime().split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Obtenir l'heure de fin en minutes depuis minuit
   */
  getWorkEndMinutes(): number {
    const [hours, minutes] = this.getWorkEndTime().split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Obtenir la tolérance de retard en minutes
   */
  getLateToleranceMinutes(): number {
    return this.get('lateToleranceMinutes');
  }

  /**
   * Vérifier si une heure est en retard
   */
  isLate(timeString: string): boolean {
    if (!timeString) return false;
    const [hours, minutes] = timeString.split(':').map(Number);
    const timeInMinutes = hours * 60 + minutes;
    const startWithTolerance = this.getWorkStartMinutes() + this.getLateToleranceMinutes();
    return timeInMinutes > startWithTolerance;
  }

  /**
   * Calculer les minutes de retard
   */
  calculateLateMinutes(timeString: string): number {
    if (!timeString) return 0;
    const [hours, minutes] = timeString.split(':').map(Number);
    const timeInMinutes = hours * 60 + minutes;
    const startWithTolerance = this.getWorkStartMinutes() + this.getLateToleranceMinutes();
    return Math.max(0, timeInMinutes - startWithTolerance);
  }

  /**
   * Obtenir la durée de pause déjeuner
   */
  getLunchBreakDuration(): number {
    return this.get('lunchBreakDuration');
  }

  /**
   * Obtenir les jours de congé annuels
   */
  getAnnualLeaveDays(): number {
    return this.get('annualLeaveDays');
  }

  /**
   * Obtenir l'URL de photo par défaut
   */
  getDefaultPhotoUrl(name?: string): string {
    if (name) {
      const encodedName = encodeURIComponent(name);
      return `https://ui-avatars.com/api/?background=f97316&color=fff&name=${encodedName}`;
    }
    return this.get('defaultPhotoUrl');
  }

  /**
   * Obtenir l'intervalle de rafraîchissement en millisecondes
   * (stocké en secondes dans les paramètres)
   */
  getRefreshInterval(): number {
    const value = this.get('refreshInterval');
    // Si la valeur est inférieure à 1000, c'est probablement en secondes
    // Convertir en millisecondes
    if (value < 1000) {
      return value * 1000;
    }
    return value;
  }

  /**
   * Obtenir le nombre de lignes par page pour les tableaux
   */
  getTableRowsPerPage(): number {
    return this.get('tableRowsPerPage');
  }

  /**
   * Calculer la durée de travail journalière en minutes (sans pause)
   */
  getWorkDayMinutes(): number {
    return this.getWorkEndMinutes() - this.getWorkStartMinutes() - this.getLunchBreakDuration();
  }

  /**
   * Calculer la durée de travail journalière en heures
   */
  getWorkDayHours(): number {
    return this.getWorkDayMinutes() / 60;
  }

  /**
   * Vérifier si l'heure actuelle est dans les heures de travail
   */
  isWithinWorkHours(): boolean {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const startMinutes = this.getWorkStartMinutes();
    const endMinutes = this.getWorkEndMinutes();

    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  }

  /**
   * Obtenir le message pour le bouton désactivé hors heures de travail
   */
  getOutOfWorkHoursMessage(): string {
    return `Disponible uniquement pendant les heures de travail (${this.getWorkStartTime()} - ${this.getWorkEndTime()})`;
  }
}
