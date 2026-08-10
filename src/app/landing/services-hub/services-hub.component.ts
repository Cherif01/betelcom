import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterModule } from '@angular/router';
import { AuthServiceService } from '../../admin/services/auth/auth-service.service';

interface ServiceCard {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  gradient: string;
  route: string;
  enabled: boolean;
  badge?: string;
  requiresServices?: boolean;
  adminOnly?: boolean;
  requiresStockServices?: boolean;
  // Pourcentage d'avancement du développement (affiché quand enabled = false)
  progress?: number;
}

@Component({
  selector: 'app-services-hub',
  standalone: true,
  imports: [CommonModule, MatIconModule, RouterModule],
  templateUrl: './services-hub.component.html',
  styleUrl: './services-hub.component.scss',
})
export class ServicesHubComponent implements OnInit {
  currentUser: any = null;
  companyName: string = 'GROUPE BETELCOM';
  greeting: string = '';
  loading = true;
  userServices: any[] = [];
  showAccessDenied = false;
  accessDeniedMessage = '';

  // Loading overlay
  showLoadingOverlay = false;
  loadingProgress = 0;
  loadingAppName = '';

  services: ServiceCard[] = [
    {
      id: 'portail',
      title: 'Portail Validation',
      description:
        "Gestion des demandes d'achat, réquisitions et validation des documents internes.",
      icon: 'verified',
      color: '#8B5CF6',
      gradient: 'linear-gradient(135deg, #8B5CF6 0%, #A78BFA 100%)',
      route: '/portail-admin/dashboard',
      enabled: true,
      badge: 'Actif',
      requiresServices: true,
    },
    {
      id: 'sgrh',
      title: 'Ressources Humaines',
      description:
        'Système de gestion des ressources humaines : employés, paie, congés et présences.',
      icon: 'groups',
      color: '#2563EB',
      gradient: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
      route: '/sgrh/dashboard',
      enabled: true,
      badge: 'Actif',
      requiresServices: false,
    },
    {
      id: 'stock',
      title: 'Gestion Stock',
      description:
        'Inventaire, mouvements de stock, entrées/sorties et alertes de réapprovisionnement.',
      icon: 'inventory_2',
      color: '#059669',
      gradient: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
      route: '/stock/categories',
      enabled: true,
      badge: 'Actif',
      requiresServices: false,
      adminOnly: false,
      requiresStockServices: true,
    },
    {
      id: 'projets',
      title: 'Gestion de Projet',
      description:
        'Suivi des projets, planification des tâches et gestion des équipes terrain.',
      icon: 'engineering',
      color: '#667eea',
      gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      route: '/projet/filiales',
      enabled: false,
      badge: 'En développement',
      requiresServices: false,
      adminOnly: true,
      progress: 0,
    },
    {
      id: 'prestataire-sous-traitance',
      title: 'Prestataire et sous-traitance',
      description:
        'Contrats de prestation, suivi des sous-traitants et pilotage des interventions externes.',
      icon: 'handshake',
      color: '#F59E0B',
      gradient: 'linear-gradient(135deg, #F59E0B 0%, #F97316 100%)',
      route: '/prestataire-sous-traitance/dashboard',
      enabled: false,
      badge: 'En développement',
      requiresServices: false,
      adminOnly: true,
      progress: 0,
    },
    {
      id: 'maintenance-sites',
      title: 'Maintenance des sites',
      description:
        'Planification et suivi des maintenances préventives et curatives des sites techniques.',
      icon: 'build_circle',
      color: '#0EA5E9',
      gradient: 'linear-gradient(135deg, #0EA5E9 0%, #0284C7 100%)',
      route: '/maintenance-sites/dashboard',
      enabled: false,
      badge: 'En développement',
      requiresServices: false,
      adminOnly: true,
      progress: 0,
    },
  ];

  constructor(
    private router: Router,
    private authService: AuthServiceService,
  ) {
    this.setGreeting();
    this.loadFromLocalStorage();
  }

  ngOnInit(): void {
    // Réinitialiser le loader au cas où on revient d'une redirection
    this.showLoadingOverlay = false;
    this.loadingProgress = 0;
    this.loadingAppName = '';

    // Assigner un pourcentage d'avancement aléatoire (5-15%) aux apps en développement
    this.services.forEach((s) => {
      if (!s.enabled && s.progress !== undefined) {
        s.progress = Math.floor(Math.random() * 11) + 5; // 5..15 inclus
      }
    });

    this.loadUserInfo();
  }

  private setGreeting(): void {
    const hour = new Date().getHours();
    if (hour < 12) {
      this.greeting = 'Bonjour';
    } else if (hour < 18) {
      this.greeting = 'Bon après-midi';
    } else {
      this.greeting = 'Bonsoir';
    }
  }

  private loadFromLocalStorage(): void {
    // Charger les données depuis localStorage en attendant l'API
    const userStr = localStorage.getItem('user');

    if (userStr) {
      try {
        this.currentUser = JSON.parse(userStr);
      } catch (e) {}
    }

    // Forcer le nom "GROUPE BETELCOM" (ne pas charger depuis localStorage)
    this.companyName = 'GROUPE BETELCOM';
  }

  private loadUserInfo(): void {
    this.authService.getList('auth', 'users/auth').subscribe({
      next: (res: any) => {
        if (res && res.data) {
          // Préserver les stock_services du login si l'API users/auth ne les renvoie pas
          const previousStockServices = this.currentUser?.stock_services;
          this.currentUser = {
            ...res.data,
            stock_services:
              res.data.stock_services ?? previousStockServices ?? [],
          };
          this.userServices = res.data.services || [];
        }
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  // Obtenir le prénom (premier mot du nom complet)
  get userFirstName(): string {
    if (!this.currentUser?.name) return 'Utilisateur';
    return this.currentUser.name.split(' ')[0];
  }

  // Obtenir les initiales pour l'avatar
  get userInitials(): string {
    if (!this.currentUser?.name) return 'U';
    const names = this.currentUser.name.split(' ');
    if (names.length >= 2) {
      return names[0].charAt(0) + names[1].charAt(0);
    }
    return names[0].charAt(0);
  }

  // Obtenir le nom du rôle
  get userRoleName(): string {
    return (
      this.currentUser?.role_user?.name ||
      this.currentUser?.roleUser?.name ||
      this.currentUser?.role ||
      'Utilisateur'
    );
  }

  // Récupérer le rôle effectif (prioriser role_user.name)
  private get effectiveRole(): string {
    return (
      this.currentUser?.role_user?.name ||
      this.currentUser?.roleUser?.name ||
      this.currentUser?.role ||
      ''
    ).toLowerCase();
  }

  // Vérifier si l'utilisateur est un super_admin
  get isSuperAdmin(): boolean {
    return (
      this.effectiveRole.includes('super') ||
      this.effectiveRole === 'superadmin'
    );
  }

  // Vérifier si l'utilisateur est un simple "user"
  get isSimpleUser(): boolean {
    // Vérifier par ID de rôle - Secrétaire RH (4) n'est pas un simple user
    const roleId = this.currentUser?.role_id || this.currentUser?.role_user?.id;
    if (roleId === 4) return false;

    // Un simple user a un rôle "user" ou "utilisateur" ET pas de role_user spécial
    const hasSpecialRole =
      this.currentUser?.role_user?.name || this.currentUser?.roleUser?.name;
    if (hasSpecialRole) {
      // Si le role_user.name contient admin, super, rh ou secrétaire, ce n'est pas un simple user
      const roleName = hasSpecialRole.toLowerCase();
      return (
        !roleName.includes('admin') &&
        !roleName.includes('super') &&
        !roleName.includes('rh') &&
        !roleName.includes('secrétaire')
      );
    }
    return (
      this.effectiveRole === 'user' ||
      this.effectiveRole === 'utilisateur' ||
      this.effectiveRole === 'utilisateur standard'
    );
  }

  // Vérifier si l'utilisateur est un admin (admin ou super-admin)
  get isAdmin(): boolean {
    return (
      this.effectiveRole.includes('admin') ||
      this.effectiveRole.includes('super') ||
      this.effectiveRole === 'administrateur'
    );
  }

  // Vérifier si l'utilisateur a accès à SGRH (RH, Admin, Super Admin, Secrétaire RH)
  get hasAccessToSGRH(): boolean {
    if (this.isSuperAdmin) return true;
    // Vérifier par ID de rôle (4 = Secrétaire Ressources Humaines)
    const roleId = this.currentUser?.role_id || this.currentUser?.role_user?.id;
    if (roleId === 4) return true;
    return (
      this.effectiveRole.includes('admin') ||
      this.effectiveRole.includes('rh') ||
      this.effectiveRole.includes('ressources humaines') ||
      this.effectiveRole.includes('manager') ||
      this.effectiveRole.includes('secrétaire')
    );
  }

  // Vérifier si l'utilisateur a accès au Scanner Présence
  get hasAccessToScanner(): boolean {
    if (this.isSuperAdmin) return true;
    return (
      this.effectiveRole.includes('admin') ||
      this.effectiveRole.includes('rh') ||
      this.effectiveRole.includes('ressources humaines') ||
      this.effectiveRole.includes('secrétaire')
    );
  }

  // Affectations de stock de l'utilisateur connecté (renvoyées par /api/auth/login)
  private get userStockServices(): any[] {
    const list = this.currentUser?.stock_services;
    return Array.isArray(list) ? list : [];
  }

  // Vérifier si l'utilisateur a accès au module Stock
  // Admin/SuperAdmin → toujours
  // Sinon → au moins une affectation active dans stock_services
  get hasAccessToStock(): boolean {
    if (this.isAdmin || this.isSuperAdmin) return true;
    return this.userStockServices.length > 0;
  }

  // Afficher toutes les applications du système
  // (les apps sans accès seront marquées "Aucun accès" dans la vue)
  get availableServices(): ServiceCard[] {
    return this.services;
  }

  // Vérifier si l'utilisateur a accès à une application spécifique
  hasRoleAccessToService(service: ServiceCard): boolean {
    // Les super_admin ont accès à tout
    if (this.isSuperAdmin) return true;

    // Pour les apps réservées aux admins
    if (service.adminOnly) {
      return this.isAdmin;
    }

    // Pour le Stock : admin OU utilisateur affecté à au moins un service de stock
    if (service.requiresStockServices) {
      return this.hasAccessToStock;
    }

    // Les simples users (sans affectation stock) n'ont accès qu'au portail
    if (this.isSimpleUser) {
      return service.id === 'portail';
    }

    // Pour SGRH, vérifier les rôles autorisés (Admin, RH, Secrétaire RH, Manager)
    if (service.id === 'sgrh') {
      return this.hasAccessToSGRH;
    }

    // Les autres rôles ont accès aux autres apps
    return true;
  }

  // Navigation vers le scanner
  goToScanner(): void {
    this.startLoadingAndNavigate('Scanner Présence', '/scan-presence');
  }

  openService(service: ServiceCard): void {
    if (!service.enabled) {
      this.accessDeniedMessage = `L'application ${service.title} est actuellement en cours de développement et n'est pas encore disponible.`;
      this.showAccessDenied = true;
      return;
    }

    // Vérifier si l'utilisateur a le rôle pour accéder à cette app
    if (!this.hasRoleAccessToService(service)) {
      this.accessDeniedMessage = `Votre rôle ne vous permet pas d'accéder à ${service.title}. Veuillez contacter votre administrateur.`;
      this.showAccessDenied = true;
      return;
    }

    // Vérifier si le service nécessite des services assignés (sauf super_admin)
    if (
      !this.isSuperAdmin &&
      service.requiresServices &&
      (!this.userServices || this.userServices.length === 0)
    ) {
      this.accessDeniedMessage = `Vous n'êtes affecté à aucun service. Veuillez contacter votre administrateur pour accéder au ${service.title}.`;
      this.showAccessDenied = true;
      return;
    }

    // Pour le Stock : non-admin doit être affecté à au moins un service de stock
    if (
      !this.isAdmin &&
      !this.isSuperAdmin &&
      service.requiresStockServices &&
      this.userStockServices.length === 0
    ) {
      this.accessDeniedMessage = `Vous n'êtes affecté à aucun service de stock. Veuillez contacter votre administrateur.`;
      this.showAccessDenied = true;
      return;
    }

    // Afficher le loader avec progression
    this.startLoadingAndNavigate(service.title, service.route);
  }

  private startLoadingAndNavigate(appName: string, route: string): void {
    this.loadingAppName = appName;
    this.loadingProgress = 0;
    this.showLoadingOverlay = true;

    const interval = setInterval(() => {
      if (this.loadingProgress < 90) {
        this.loadingProgress += Math.random() * 15 + 5;
        if (this.loadingProgress > 90) this.loadingProgress = 90;
      }
    }, 150);

    // Naviguer après un court délai pour permettre l'animation
    setTimeout(() => {
      this.loadingProgress = 100;
      setTimeout(() => {
        clearInterval(interval);
        this.router.navigateByUrl(route).then(
          (success) => {
            if (!success) {
              // Navigation échouée ou redirigée
              this.showLoadingOverlay = false;
            }
          },
          () => {
            // Erreur de navigation
            this.showLoadingOverlay = false;
          },
        );
      }, 200);
    }, 800);
  }

  closeAccessDenied(): void {
    this.showAccessDenied = false;
    this.accessDeniedMessage = '';
  }

  hasAccessToService(service: ServiceCard): boolean {
    if (!service.enabled) return false;
    // Vérifier d'abord l'accès par rôle
    if (!this.hasRoleAccessToService(service)) return false;
    // Les super_admin ont accès à tout
    if (this.isSuperAdmin) return true;
    // Vérifier les services assignés pour le portail
    if (service.requiresServices) {
      return this.userServices && this.userServices.length > 0;
    }
    // Vérifier les affectations stock
    if (service.requiresStockServices) {
      return this.isAdmin || this.userStockServices.length > 0;
    }
    return true;
  }

  getServiceBadge(service: ServiceCard): string {
    // App non activée - toujours afficher "En développement"
    if (!service.enabled) return 'En développement';
    // Si un badge personnalisé est défini, l'utiliser
    if (service.badge) return service.badge;
    // App activée - afficher "Actif"
    return 'Actif';
  }

  isServiceRestricted(service: ServiceCard): boolean {
    // Vérifier d'abord si pas d'accès par rôle
    if (!this.hasRoleAccessToService(service)) return true;
    // Les super_admin n'ont jamais de restrictions
    if (this.isSuperAdmin) return false;
    // Vérifier les services portail assignés
    if (
      service.enabled &&
      service.requiresServices === true &&
      (!this.userServices || this.userServices.length === 0)
    ) {
      return true;
    }
    // Vérifier les affectations stock (sauf admin)
    if (
      !this.isAdmin &&
      service.enabled &&
      service.requiresStockServices === true &&
      this.userStockServices.length === 0
    ) {
      return true;
    }
    return false;
  }

  logout(): void {
    localStorage.clear();
    this.router.navigate(['/home']);
  }

  goHome(): void {
    this.router.navigate(['/home']);
  }
}
