import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AppSettingsService } from '../../../../shared/services/settings/app-settings.service';
import { ToastrService } from 'ngx-toastr';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmActionDialogComponent } from '../../../../portail/_modal/confirm-action-dialog/confirm-action-dialog.component';

interface SettingItem {
  id: number | null;
  key: string;
  label: string;
  description: string;
  type: 'toggle' | 'select' | 'input' | 'number' | 'color' | 'time';
  value: any;
  options?: { value: any; label: string }[];
  min?: number;
  max?: number;
  suffix?: string;
}

interface ApiSetting {
  id: number;
  cle: string;
  valeur: string;
  description: string;
}

interface SettingGroup {
  title: string;
  icon: string;
  description: string;
  settings: SettingItem[];
}

@Component({
  selector: 'app-global-settings',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './global-settings.component.html',
  styleUrl: './global-settings.component.scss'
})
export class GlobalSettingsComponent implements OnInit {
  loading = true;
  saving = false;
  selectedTabIndex = 0;
  hasChanges = false;

  // Forms
  generalForm!: FormGroup;
  horairesForm!: FormGroup;
  congesForm!: FormGroup;
  notificationsForm!: FormGroup;
  systemForm!: FormGroup;

  // Settings Tabs Configuration
  tabs = [
    { label: 'Entreprise', icon: 'business' },
    { label: 'Horaires', icon: 'schedule' },
    { label: 'Congés', icon: 'beach_access' },
    { label: 'Notifications', icon: 'notifications' },
    { label: 'Système', icon: 'settings' }
  ];

  // ============================================
  // TAB 1: PARAMÈTRES ENTREPRISE (8 settings)
  // ============================================
  generalSettings: SettingGroup = {
    title: 'Informations Entreprise',
    icon: 'business',
    description: 'Configuration des informations de votre entreprise',
    settings: [
      { id: null, key: 'companyName', label: 'Nom de l\'entreprise', description: 'Affiché sur les documents et rapports', type: 'input', value: 'BETELCOM' },
      { id: null, key: 'companyLogo', label: 'URL du Logo', description: 'Chemin vers le logo', type: 'input', value: 'public/logo.png' },
      { id: null, key: 'companyEmail', label: 'Email de contact', description: 'Email principal', type: 'input', value: 'contact@betelcom.com' },
      { id: null, key: 'companyWebsite', label: 'Site web', description: 'URL du site web', type: 'input', value: 'www.betelcom.com' },
      { id: null, key: 'currency', label: 'Devise', description: 'Devise pour les paiements', type: 'select', value: 'GNF', options: [
        { value: 'GNF', label: 'Franc Guinéen (GNF)' },
        { value: 'USD', label: 'Dollar US ($)' },
        { value: 'EUR', label: 'Euro (€)' },
        { value: 'XOF', label: 'Franc CFA (XOF)' }
      ]},
      { id: null, key: 'timezone', label: 'Fuseau horaire', description: 'Fuseau horaire', type: 'select', value: 'Africa/Conakry', options: [
        { value: 'Africa/Conakry', label: 'Conakry (GMT+0)' },
        { value: 'Africa/Dakar', label: 'Dakar (GMT+0)' },
        { value: 'Europe/Paris', label: 'Paris (GMT+1)' }
      ]},
      { id: null, key: 'dateFormat', label: 'Format de date', description: 'Format d\'affichage des dates', type: 'select', value: 'dd/MM/yyyy', options: [
        { value: 'dd/MM/yyyy', label: 'JJ/MM/AAAA' },
        { value: 'yyyy-MM-dd', label: 'AAAA-MM-JJ' }
      ]},
      { id: null, key: 'defaultLanguage', label: 'Langue par défaut', description: 'Langue de l\'application', type: 'select', value: 'fr', options: [
        { value: 'fr', label: 'Français' },
        { value: 'en', label: 'English' }
      ]}
    ]
  };

  // ============================================
  // TAB 2: PARAMÈTRES HORAIRES (4 settings)
  // ============================================
  horairesSettings: SettingGroup = {
    title: 'Horaires de Travail',
    icon: 'schedule',
    description: 'Configuration des horaires et calculs de présence',
    settings: [
      { id: null, key: 'workStartTime', label: 'Heure de début', description: 'Début de la journée de travail', type: 'time', value: '08:00' },
      { id: null, key: 'workEndTime', label: 'Heure de fin', description: 'Fin de la journée de travail', type: 'time', value: '17:30' },
      { id: null, key: 'lunchBreakDuration', label: 'Durée pause déjeuner', description: 'En minutes', type: 'number', value: 60, min: 0, max: 120, suffix: 'min' },
      { id: null, key: 'lateToleranceMinutes', label: 'Tolérance de retard', description: 'Minutes avant de marquer un retard', type: 'number', value: 15, min: 0, max: 60, suffix: 'min' }
    ]
  };

  // ============================================
  // TAB 3: PARAMÈTRES CONGÉS (3 settings)
  // ============================================
  congesSettings: SettingGroup = {
    title: 'Gestion des Congés',
    icon: 'beach_access',
    description: 'Configuration des règles de congés',
    settings: [
      { id: null, key: 'annualLeaveDays', label: 'Congés annuels', description: 'Jours de congé par an', type: 'number', value: 30, min: 0, max: 60, suffix: 'jours' },
      { id: null, key: 'autoApproveLeave', label: 'Approbation automatique', description: 'Approuver automatiquement les congés courts', type: 'toggle', value: false },
      { id: null, key: 'maxLeaveAutoApprove', label: 'Jours max auto-approbation', description: 'Jours maximum pour l\'auto-approbation', type: 'number', value: 2, min: 1, max: 5, suffix: 'jours' }
    ]
  };

  // ============================================
  // TAB 4: PARAMÈTRES NOTIFICATIONS (3 settings)
  // ============================================
  notificationSettings: SettingGroup = {
    title: 'Notifications',
    icon: 'notifications_active',
    description: 'Gérez les notifications de l\'application',
    settings: [
      { id: null, key: 'emailNotifications', label: 'Notifications email', description: 'Recevoir des notifications par email', type: 'toggle', value: true },
      { id: null, key: 'smsNotifications', label: 'Notifications SMS', description: 'Recevoir des notifications par SMS', type: 'toggle', value: false },
      { id: null, key: 'pushNotifications', label: 'Notifications push', description: 'Recevoir des notifications dans le navigateur', type: 'toggle', value: true }
    ]
  };

  // ============================================
  // TAB 5: PARAMÈTRES SYSTÈME (8 settings)
  // ============================================
  systemSettings: SettingGroup = {
    title: 'Paramètres Système',
    icon: 'settings_applications',
    description: 'Configuration technique de l\'application',
    settings: [
      { id: null, key: 'refreshInterval', label: 'Intervalle rafraîchissement', description: 'En secondes', type: 'number', value: 30, min: 10, max: 300, suffix: 'sec' },
      { id: null, key: 'sessionTimeout', label: 'Expiration session', description: 'Durée avant déconnexion (minutes)', type: 'number', value: 60, min: 5, max: 480, suffix: 'min' },
      { id: null, key: 'tableRowsPerPage', label: 'Lignes par page', description: 'Nombre de lignes dans les tableaux', type: 'select', value: 10, options: [
        { value: 5, label: '5 lignes' },
        { value: 10, label: '10 lignes' },
        { value: 25, label: '25 lignes' },
        { value: 50, label: '50 lignes' }
      ]},
      { id: null, key: 'primaryColor', label: 'Couleur principale', description: 'Couleur d\'accent', type: 'color', value: '#f97316' },
      { id: null, key: 'theme', label: 'Thème', description: 'Apparence de l\'application', type: 'select', value: 'light', options: [
        { value: 'light', label: 'Clair' },
        { value: 'dark', label: 'Sombre' }
      ]},
      { id: null, key: 'twoFactorAuth', label: 'Double authentification', description: 'Activer la 2FA', type: 'toggle', value: false },
      { id: null, key: 'maintenanceMode', label: 'Mode maintenance', description: 'Accès admin uniquement', type: 'toggle', value: false },
      { id: null, key: 'defaultPhotoUrl', label: 'Photo par défaut', description: 'URL de la photo par défaut', type: 'input', value: 'https://ui-avatars.com/api/?background=f97316&color=fff&name=User' }
    ]
  };

  constructor(
    private fb: FormBuilder,
    private service: PublicServiceService,
    private appSettings: AppSettingsService,
    private toastr: ToastrService,
    private dialog: MatDialog
  ) {
    this.initForms();
  }

  ngOnInit(): void {
    this.loadSettings();
  }

  private initForms(): void {
    this.generalForm = this.createFormFromSettings(this.generalSettings.settings);
    this.horairesForm = this.createFormFromSettings(this.horairesSettings.settings);
    this.congesForm = this.createFormFromSettings(this.congesSettings.settings);
    this.notificationsForm = this.createFormFromSettings(this.notificationSettings.settings);
    this.systemForm = this.createFormFromSettings(this.systemSettings.settings);

    // Track changes
    [this.generalForm, this.horairesForm, this.congesForm, this.notificationsForm, this.systemForm]
      .forEach(form => {
        form.valueChanges.subscribe(() => {
          this.hasChanges = true;
        });
      });
  }

  private createFormFromSettings(settings: SettingItem[]): FormGroup {
    const formConfig: { [key: string]: any } = {};
    settings.forEach(setting => {
      formConfig[setting.key] = [setting.value];
    });
    return this.fb.group(formConfig);
  }

  loadSettings(): void {
    this.loading = true;

    this.service.getall('settings', 'app-settings', true).subscribe({
      next: (res: any) => {
        const apiSettings: ApiSetting[] = res.data || res || [];
        this.mapApiSettingsToForms(apiSettings);
        localStorage.setItem('app_settings', JSON.stringify(apiSettings));
        this.loading = false;
        this.hasChanges = false;
      },
      error: (err) => {
        console.error('Erreur chargement paramètres:', err);
        const cachedSettings = localStorage.getItem('app_settings');
        if (cachedSettings) {
          try {
            const apiSettings: ApiSetting[] = JSON.parse(cachedSettings);
            this.mapApiSettingsToForms(apiSettings);
          } catch (e) {
            console.warn('Erreur parsing cache:', e);
          }
        }
        this.loading = false;
      }
    });
  }

  private mapApiSettingsToForms(apiSettings: ApiSetting[]): void {
    const allSettingsGroups = [
      this.generalSettings,
      this.horairesSettings,
      this.congesSettings,
      this.notificationSettings,
      this.systemSettings
    ];

    const allForms = [
      this.generalForm,
      this.horairesForm,
      this.congesForm,
      this.notificationsForm,
      this.systemForm
    ];

    // Créer un map clé -> setting API
    const settingsMap = new Map<string, ApiSetting>();
    apiSettings.forEach(s => settingsMap.set(s.cle, s));

    allSettingsGroups.forEach((group, groupIndex) => {
      const form = allForms[groupIndex];

      group.settings.forEach(setting => {
        const apiSetting = settingsMap.get(setting.key);
        if (apiSetting) {
          // Mettre à jour l'ID depuis l'API
          setting.id = apiSetting.id;
          const value = this.parseValue(apiSetting.valeur, setting.type);
          form.get(setting.key)?.setValue(value, { emitEvent: false });
        }
      });
    });
  }

  private parseValue(valeur: string, type: string): any {
    switch (type) {
      case 'toggle':
        return valeur === 'true' || valeur === '1';
      case 'number':
        return parseInt(valeur, 10) || 0;
      default:
        return valeur;
    }
  }

  saveSettings(): void {
    this.saving = true;

    const payload = {
      settings: this.buildSettingsPayload()
    };

    console.log('Payload envoyé:', payload);

    this.service.create('settings', 'app-settings', payload, true).subscribe({
      next: (res: any) => {
        this.toastr.success('Paramètres enregistrés avec succès');
        this.saving = false;
        this.hasChanges = false;

        if (res.data) {
          this.mapApiSettingsToForms(res.data);
          localStorage.setItem('app_settings', JSON.stringify(res.data));
          this.appSettings.updateSettings(res.data);
        }
      },
      error: (err) => {
        console.error('Erreur sauvegarde:', err);
        this.toastr.error('Erreur lors de l\'enregistrement');
        this.saving = false;
      }
    });
  }

  private buildSettingsPayload(): Array<{id: number | null, cle: string, valeur: string, description: string}> {
    const allSettingsGroups = [
      this.generalSettings,
      this.horairesSettings,
      this.congesSettings,
      this.notificationSettings,
      this.systemSettings
    ];

    const allForms = [
      this.generalForm,
      this.horairesForm,
      this.congesForm,
      this.notificationsForm,
      this.systemForm
    ];

    const settingsPayload: Array<{id: number | null, cle: string, valeur: string, description: string}> = [];

    allSettingsGroups.forEach((group, groupIndex) => {
      const form = allForms[groupIndex];

      group.settings.forEach(setting => {
        const formValue = form.get(setting.key)?.value;

        settingsPayload.push({
          id: setting.id, // null pour create, number pour update
          cle: setting.key,
          valeur: String(formValue),
          description: setting.description
        });
      });
    });

    return settingsPayload;
  }

  resetSettings(): void {
    this.dialog.open(ConfirmActionDialogComponent, {
      width: '400px',
      data: {
        title: 'Réinitialiser les paramètres ?',
        message: 'Tous les paramètres seront remis à leurs valeurs par défaut.',
        color: 'warning',
        confirmText: 'Oui, réinitialiser',
        cancelText: 'Annuler'
      }
    }).afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.resetFormsToDefaults();
        this.hasChanges = true;
        this.toastr.info('Paramètres réinitialisés. Cliquez sur "Enregistrer" pour sauvegarder.');
      }
    });
  }

  private resetFormsToDefaults(): void {
    const allSettingsGroups = [
      this.generalSettings,
      this.horairesSettings,
      this.congesSettings,
      this.notificationSettings,
      this.systemSettings
    ];

    const allForms = [
      this.generalForm,
      this.horairesForm,
      this.congesForm,
      this.notificationsForm,
      this.systemForm
    ];

    allSettingsGroups.forEach((group, groupIndex) => {
      const form = allForms[groupIndex];
      group.settings.forEach(setting => {
        form.get(setting.key)?.setValue(setting.value);
      });
    });
  }

  getSettingsForTab(index: number): SettingGroup {
    const groups = [
      this.generalSettings,
      this.horairesSettings,
      this.congesSettings,
      this.notificationSettings,
      this.systemSettings
    ];
    return groups[index];
  }

  getFormForTab(index: number): FormGroup {
    const forms = [
      this.generalForm,
      this.horairesForm,
      this.congesForm,
      this.notificationsForm,
      this.systemForm
    ];
    return forms[index];
  }

  onTabChange(index: number): void {
    this.selectedTabIndex = index;
  }

  exportSettings(): void {
    const allSettings = {
      ...this.generalForm.value,
      ...this.horairesForm.value,
      ...this.congesForm.value,
      ...this.notificationsForm.value,
      ...this.systemForm.value
    };

    const dataStr = JSON.stringify(allSettings, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `settings-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
    this.toastr.success('Paramètres exportés');
  }

  importSettings(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        try {
          const settings = JSON.parse(e.target.result);
          if (Array.isArray(settings)) {
            this.mapApiSettingsToForms(settings);
          } else {
            this.populateFormsFromKeyValue(settings);
          }
          this.hasChanges = true;
          this.toastr.success('Paramètres importés. N\'oubliez pas de sauvegarder.');
        } catch (error) {
          this.toastr.error('Fichier de configuration invalide');
        }
      };
      reader.readAsText(file);
    }
  }

  private populateFormsFromKeyValue(data: { [key: string]: any }): void {
    const allForms = [
      this.generalForm,
      this.horairesForm,
      this.congesForm,
      this.notificationsForm,
      this.systemForm
    ];

    allForms.forEach(form => {
      Object.keys(form.controls).forEach(key => {
        if (data[key] !== undefined) {
          form.get(key)?.setValue(data[key]);
        }
      });
    });
  }
}
