import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewInit,
  inject,
  HostListener,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { Html5Qrcode, Html5QrcodeScannerState, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  DepartMotifDialogComponent,
  DepartMotifDialogResult,
} from '../../../_dialogs/depart-motif-dialog/depart-motif-dialog.component';
import { ProfileNotFoundDialogComponent } from '../../../_dialogs/profile-not-found-dialog/profile-not-found-dialog.component';

interface Employee {
  id: number;
  code_employee: string;
  nom: string;
  prenom: string;
  photo: string;
  genre: string;
  telephone: string;
  email: string;
  date_embauche: string;
  date_naissance: string;
  nationality: string;
  pays: string;
  ville: string;
  situation_matrimoniale: string;
  etat: string;
  mobility: string;
  status_employee: number;
  age: number;
  departements?: Array<{
    id: number;
    departement: {
      id: number;
      reference: string;
      libelle: string;
      description: string | null;
      status_departement: number;
    };
  }>;
  fonctions?: Array<{
    id: number;
    fonction: {
      id: number;
      libelle: string;
      description: string | null;
    };
  }>;
  latestContrat?: {
    id: number;
    libelle: string;
    date_debut: string;
    date_fin: string;
    jours: number;
  };
  pointage?: {
    heure_entree: string | null;
    debut_pause: string | null;
    fin_pause: string | null;
    heure_sortie: string | null;
    heure_travail: string;
  };
}

interface PointageType {
  type: 'arriver' | 'debut_pause' | 'fin_pause' | 'depart';
  label: string;
  icon: string;
  color: string;
  gradient: string;
}

@Component({
  selector: 'app-scan-presence',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatMenuModule,
    MatDialogModule,
    MatTooltipModule,
  ],
  templateUrl: './scan-presence.component.html',
  styleUrl: './scan-presence.component.scss',
  standalone: true,
})
export class ScanPresenceComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('qrReader', { static: false }) qrReader!: ElementRef;

  private dialog = inject(MatDialog);
  private html5QrCode: Html5Qrcode | null = null;
  private isScanning = false;

  isScannerActive = true;
  currentCamera: 'front' | 'back' = 'front';
  availableCameras: any[] = [];
  selectedDeviceId: string = '';

  scannedEmployee: Employee | null = null;
  isLoadingProfile = false;
  showSuccessAnimation = false;
  private lastScannedCode: string = '';

  pointageTypes: PointageType[] = [
    {
      type: 'arriver',
      label: 'Arrivée',
      icon: 'login',
      color: '#10b981',
      gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    },
    {
      type: 'debut_pause',
      label: 'Pause',
      icon: 'coffee',
      color: '#f59e0b',
      gradient: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
    },
    {
      type: 'fin_pause',
      label: 'Retour Pause',
      icon: 'replay',
      color: '#3b82f6',
      gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
    },
    {
      type: 'depart',
      label: 'Départ',
      icon: 'logout',
      color: '#ef4444',
      gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    },
  ];

  currentTime: string = '';
  currentDate: string = '';
  private timeInterval: any;

  // Fullscreen
  isFullscreen = false;

  // Web Audio pour les bips success / error
  private audioCtx: AudioContext | null = null;

  constructor(
    private service: PublicServiceService,
    private toastr: ToastrService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.updateDateTime();
    this.timeInterval = setInterval(() => this.updateDateTime(), 1000);
    this.checkFullscreenStatus();
    // Activer le fullscreen automatiquement au lancement
    this.enterFullscreenOnInit();
  }

  /**
   * Active le mode plein écran automatiquement au lancement du composant
   */
  private async enterFullscreenOnInit(): Promise<void> {
    // Petit délai pour s'assurer que le DOM est prêt
    setTimeout(async () => {
      if (!this.isFullscreen) {
        try {
          const elem = document.documentElement;
          if (elem.requestFullscreen) {
            await elem.requestFullscreen();
          } else if ((elem as any).webkitRequestFullscreen) {
            await (elem as any).webkitRequestFullscreen();
          } else if ((elem as any).mozRequestFullScreen) {
            await (elem as any).mozRequestFullScreen();
          } else if ((elem as any).msRequestFullscreen) {
            await (elem as any).msRequestFullscreen();
          }
        } catch (error) {
          // Fullscreen peut échouer si l'utilisateur n'a pas interagi avec la page
          console.log('Fullscreen auto-activation requires user interaction');
        }
      }
    }, 500);
  }

  @HostListener('document:fullscreenchange')
  @HostListener('document:webkitfullscreenchange')
  @HostListener('document:mozfullscreenchange')
  @HostListener('document:MSFullscreenChange')
  onFullscreenChange(): void {
    this.checkFullscreenStatus();
  }

  checkFullscreenStatus(): void {
    this.isFullscreen = !!(
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement
    );
  }

  async toggleFullscreen(): Promise<void> {
    try {
      if (!this.isFullscreen) {
        const elem = document.documentElement;
        if (elem.requestFullscreen) {
          await elem.requestFullscreen();
        } else if ((elem as any).webkitRequestFullscreen) {
          await (elem as any).webkitRequestFullscreen();
        } else if ((elem as any).mozRequestFullScreen) {
          await (elem as any).mozRequestFullScreen();
        } else if ((elem as any).msRequestFullscreen) {
          await (elem as any).msRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        } else if ((document as any).mozCancelFullScreen) {
          await (document as any).mozCancelFullScreen();
        } else if ((document as any).msExitFullscreen) {
          await (document as any).msExitFullscreen();
        }
      }
    } catch (error) {
      console.error('Erreur fullscreen:', error);
    }
  }

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.initScanner();
    }, 500);
  }

  ngOnDestroy(): void {
    if (this.timeInterval) {
      clearInterval(this.timeInterval);
    }
    this.stopScanner();
    try {
      this.audioCtx?.close();
    } catch {}
    this.audioCtx = null;
  }

  updateDateTime(): void {
    const now = new Date();
    this.currentTime = now.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    this.currentDate = now.toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  async initScanner(): Promise<void> {
    try {
      this.html5QrCode = new Html5Qrcode('qr-reader');

      const devices = await Html5Qrcode.getCameras();

      if (devices && devices.length > 0) {
        this.availableCameras = devices;

        const frontCamera = devices.find(
          (device: any) =>
            device.label.toLowerCase().includes('front') ||
            device.label.toLowerCase().includes('face')
        );

        this.selectedDeviceId = frontCamera ? frontCamera.id : devices[0].id;

        await this.startScanning();
      } else {
        this.toastr.error('Aucune caméra disponible');
      }
    } catch (error) {
      console.error("Erreur lors de l'initialisation du scanner:", error);
      this.toastr.error("Impossible d'accéder à la caméra");
    }
  }

  async startScanning(): Promise<void> {
    if (!this.html5QrCode || this.isScanning) return;

    try {
      await this.html5QrCode.start(
        this.selectedDeviceId,
        {
          fps: 15,
          // Zone de scan adaptative : 70% du plus petit côté visible
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.7);
            return { width: size, height: size };
          },
          aspectRatio: 1.0,
          disableFlip: false,
          videoConstraints: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            facingMode: this.currentCamera === 'front' ? 'user' : 'environment',
          } as MediaTrackConstraints,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        } as any,
        (decodedText: string) => {
          this.onScanSuccess(decodedText);
        },
        (errorMessage: string) => {}
      );

      this.isScanning = true;
      this.isScannerActive = true;
    } catch (error) {
      console.error('Erreur lors du démarrage du scan:', error);
      this.toastr.error('Erreur lors du démarrage du scanner');
    }
  }

  // ============================================
  // SONS (Web Audio API — pas de fichier externe)
  // ============================================
  private ensureAudioCtx(): AudioContext | null {
    if (!this.audioCtx) {
      try {
        const Ctor: any = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (Ctor) this.audioCtx = new Ctor();
      } catch {
        this.audioCtx = null;
      }
    }
    return this.audioCtx;
  }

  /** Bip clair et propre pour un badge scanné avec succès */
  private playSuccessSound(): void {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deux notes courtes ascendantes (do → sol) — "confirmé"
    const notes: { freq: number; start: number; dur: number }[] = [
      { freq: 880, start: 0, dur: 0.10 },
      { freq: 1320, start: 0.10, dur: 0.16 },
    ];
    notes.forEach(n => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0, now + n.start);
      gain.gain.linearRampToValueAtTime(0.22, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
  }

  /** Buzz grave et court pour un badge inconnu / échec */
  private playErrorSound(): void {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deux notes courtes descendantes (grave) — "refusé"
    const notes: { freq: number; start: number; dur: number }[] = [
      { freq: 260, start: 0, dur: 0.14 },
      { freq: 190, start: 0.13, dur: 0.22 },
    ];
    notes.forEach(n => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0, now + n.start);
      gain.gain.linearRampToValueAtTime(0.16, now + n.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    });
  }

  async switchCamera(): Promise<void> {
    if (this.availableCameras.length <= 1) return;

    try {
      await this.stopScanner();

      const currentIndex = this.availableCameras.findIndex(
        (cam: any) => cam.id === this.selectedDeviceId
      );

      const nextIndex = (currentIndex + 1) % this.availableCameras.length;
      this.selectedDeviceId = this.availableCameras[nextIndex].id;
      this.currentCamera = this.currentCamera === 'front' ? 'back' : 'front';

      await this.startScanning();

      this.toastr.info('Caméra changée', '', { timeOut: 1500 });
    } catch (error) {
      console.error('Erreur lors du changement de caméra:', error);
      this.toastr.error('Erreur lors du changement de caméra');
    }
  }

  async onScanSuccess(qrCodeData: string): Promise<void> {
    if (this.isLoadingProfile) return;

    console.log('QR Code scanné:', qrCodeData);

    await this.stopScanner();
    // Nettoyer le profil précédent avant de charger le nouveau
    this.clearPreviousProfile();
    this.loadEmployeeProfile(qrCodeData);
  }

  /**
   * Nettoie le profil précédent pour éviter les mélanges de données
   */
  private clearPreviousProfile(): void {
    this.scannedEmployee = null;
    this.showSuccessAnimation = false;
  }

  loadEmployeeProfile(qrCode: string): void {
    this.isLoadingProfile = true;
    this.isScannerActive = false;
    this.lastScannedCode = qrCode;

    this.service.getInURL('rh', 'employees/search', qrCode).subscribe({
      next: (response: any) => {
        console.log('RESPONSE : ', response.data);
        if (response.status === 1 && response.data) {
          this.scannedEmployee = response.data;

          if (!this.scannedEmployee!.pointage) {
            this.scannedEmployee!.pointage = {
              heure_entree: null,
              debut_pause: null,
              fin_pause: null,
              heure_sortie: null,
              heure_travail: '00:00',
            };
          }

          this.isLoadingProfile = false;
          this.playSuccessSound();
        } else {
          this.isLoadingProfile = false;
          this.playErrorSound();
          this.openProfileNotFoundDialog();
        }
      },
      error: (error: any) => {
        console.error('Erreur:', error);
        this.isLoadingProfile = false;
        this.playErrorSound();
        this.openProfileNotFoundDialog();
      },
    });
  }

  /**
   * Ouvre le dialog "Profil introuvable" et redémarre le scanner à la fermeture
   */
  private openProfileNotFoundDialog(): void {
    const dialogRef = this.dialog.open(ProfileNotFoundDialogComponent, {
      width: '440px',
      panelClass: 'profile-not-found-panel',
      disableClose: false,
      data: {
        scannedCode: this.lastScannedCode,
      },
    });

    dialogRef.afterClosed().subscribe(() => {
      this.restartScanner();
    });
  }

  /**
   * Redémarre le scanner sans recharger la page
   * Nettoie complètement l'état précédent
   */
  private async restartScanner(): Promise<void> {
    // Nettoyage complet de l'état
    this.scannedEmployee = null;
    this.isLoadingProfile = false;
    this.showSuccessAnimation = false;
    this.lastScannedCode = '';
    this.isScannerActive = true;

    // Petit délai pour que le DOM se remette en place et l'animation de transition
    setTimeout(async () => {
      try {
        this.html5QrCode = new Html5Qrcode('qr-reader');
        await this.startScanning();
      } catch (error) {
        console.error('Erreur lors du redémarrage du scanner:', error);
        window.location.reload();
      }
    }, 400);
  }

  isButtonDisabled(type: string): boolean {
    if (!this.scannedEmployee?.pointage) return false;

    const pointage = this.scannedEmployee.pointage;

    switch (type) {
      case 'arriver':
        // Désactivé si déjà arrivé
        return !!pointage.heure_entree;

      case 'debut_pause':
        // Désactivé si: pas arrivé, déjà parti, ou pause déjà commencée
        return (
          !pointage.heure_entree ||
          !!pointage.heure_sortie ||
          !!pointage.debut_pause
        );

      case 'fin_pause':
        // Désactivé si: pause pas commencée, déjà de retour, ou déjà parti
        return (
          !pointage.debut_pause ||
          !!pointage.fin_pause ||
          !!pointage.heure_sortie
        );

      case 'depart':
        // Désactivé si: pas arrivé, déjà parti, ou en pause (pause commencée mais pas terminée)
        const enPause = !!pointage.debut_pause && !pointage.fin_pause;
        return !pointage.heure_entree || !!pointage.heure_sortie || enPause;

      default:
        return false;
    }
  }

  /**
   * Vérifie si l'heure actuelle est avant 17h30 GMT
   */
  private isBeforeEndOfDay(): boolean {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    // Avant 17h30 (17 * 60 + 30 = 1050 minutes)
    const currentMinutes = hours * 60 + minutes;
    return currentMinutes < 1050;
  }

  /**
   * Vérifie si l'heure actuelle est après 20h (fin des pointages)
   */
  isAfterClosingTime(): boolean {
    const now = new Date();
    return now.getHours() >= 20;
  }

  /**
   * Ouvre le dialog pour saisir le motif de départ anticipé
   */
  private openDepartMotifDialog(): void {
    const dialogRef = this.dialog.open(DepartMotifDialogComponent, {
      width: '450px',
      disableClose: true,
      data: {
        employeeName: `${this.scannedEmployee?.prenom} ${this.scannedEmployee?.nom}`,
        currentTime: this.currentTime,
      },
    });

    dialogRef
      .afterClosed()
      .subscribe((result: DepartMotifDialogResult | undefined) => {
        if (result && result.motif) {
          // L'utilisateur a confirmé, envoyer le pointage avec le motif
          this.executePointage('depart', result.motif, result.motifDetail);
        }
        // Si annulé (result undefined), ne rien faire
      });
  }

  /**
   * Exécute le pointage avec les données fournies
   */
  private executePointage(
    operation: string,
    motif?: string,
    motifDetail?: string
  ): void {
    const payload: any = {
      employee_id: this.scannedEmployee!.id,
      operation: operation,
    };

    // Ajouter le motif si c'est un départ anticipé
    if (motif) {
      payload.motif = motif;
      if (motifDetail) {
        payload.motif = motifDetail;
      }
    }

    this.service.create('rh', 'pointages/pointage', payload).subscribe({
      next: (response) => {
        if (response.status === 1) {
          this.showSuccessAnimation = true;
          this.playSuccessSound();
          const label =
            this.pointageTypes.find((p) => p.type === operation)?.label ||
            operation;
          this.toastr.success(`${label} enregistré avec succès!`, '', {
            timeOut: 2000,
          });

          setTimeout(() => {
            this.showSuccessAnimation = false;
            this.restartScanner();
          }, 2000);
        }
      },
      error: (error) => {
        console.error('Erreur lors du pointage:', error);
        this.playErrorSound();
        this.toastr.error("Erreur lors de l'enregistrement du pointage");
      },
    });
  }

  marquerPointage(type: PointageType): void {
    if (!this.scannedEmployee || this.isButtonDisabled(type.type)) return;

    // Bloquer les pointages après 20h
    if (this.isAfterClosingTime()) {
      this.toastr.warning(
        'Les pointages ne sont plus autorisés après 20h00',
        'Heure de fermeture dépassée',
        { timeOut: 4000 }
      );
      return;
    }

    // Si c'est un départ avant 17h30, ouvrir le dialog pour demander le motif
    if (type.type === 'depart' && this.isBeforeEndOfDay()) {
      this.openDepartMotifDialog();
      return;
    }

    // Sinon, exécuter le pointage normalement
    this.executePointage(type.type);
  }

  /**
   * Rafraîchit la page
   */
  refreshPage(): void {
    window.location.reload();
  }

  async resetScanner(): Promise<void> {
    await this.restartScanner();
  }

  async stopScanner(): Promise<void> {
    if (this.html5QrCode && this.isScanning) {
      try {
        const state = this.html5QrCode.getState();

        if (state === Html5QrcodeScannerState.SCANNING) {
          await this.html5QrCode.stop();
          this.isScanning = false;
          this.isScannerActive = false;
        }
      } catch (error) {
        console.error("Erreur lors de l'arrêt du scanner:", error);
      }
    }
  }

  hasEmployeePhoto(): boolean {
    return !!this.scannedEmployee?.photo;
  }

  getEmployeePhoto(): string {
    return this.scannedEmployee?.photo || '';
  }

  getInitials(): string {
    if (!this.scannedEmployee) return '?';
    const p = (this.scannedEmployee.prenom || '').trim();
    const n = (this.scannedEmployee.nom || '').trim();
    return ((p[0] || '') + (n[0] || '')).toUpperCase() || '?';
  }

  getAvatarColor(): string {
    if (!this.scannedEmployee) return '#ff6b00';
    const name = (this.scannedEmployee.prenom || '') + (this.scannedEmployee.nom || '');
    const colors = ['#ff6b00', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#06b6d4', '#ef4444'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }

  getDepartementLabel(): string {
    if (
      this.scannedEmployee?.departements &&
      this.scannedEmployee.departements.length > 0
    ) {
      return this.scannedEmployee.departements[0].departement.libelle;
    }
    return 'Non défini';
  }

  getFonctionLabel(): string {
    if (
      this.scannedEmployee?.fonctions &&
      this.scannedEmployee.fonctions.length > 0
    ) {
      return this.scannedEmployee.fonctions[0].fonction.libelle;
    }
    return 'Non défini';
  }

  getContratLabel(): string {
    if (this.scannedEmployee?.latestContrat) {
      return this.scannedEmployee.latestContrat.libelle;
    }
    return 'Non défini';
  }

  getEtatBadgeClass(): string {
    if (!this.scannedEmployee?.etat) return 'etat-actif';

    const etat = this.scannedEmployee.etat.toLowerCase();

    if (etat.includes('actif') || etat.includes('service')) {
      return 'etat-actif';
    } else if (etat.includes('congé') || etat.includes('pause')) {
      return 'etat-conge';
    } else if (etat.includes('retraite') || etat.includes('parti')) {
      return 'etat-retraite';
    }

    return 'etat-autre';
  }

  getPointageStatus(): string {
    if (!this.scannedEmployee?.pointage) return '';

    const p = this.scannedEmployee.pointage;

    if (p.heure_sortie) {
      return 'Journée terminée';
    } else if (p.debut_pause && !p.fin_pause) {
      return 'En pause';
    } else if (p.fin_pause && !p.heure_sortie) {
      return 'En cours (après pause)';
    } else if (p.heure_entree && !p.debut_pause) {
      return 'En cours de travail';
    }

    return 'Non arrivé';
  }

  getPointageStatusClass(): string {
    if (!this.scannedEmployee?.pointage) return 'status-absent';

    const p = this.scannedEmployee.pointage;

    if (p.heure_sortie) {
      return 'status-termine';
    } else if (p.debut_pause && !p.fin_pause) {
      return 'status-pause';
    } else if (p.fin_pause && !p.heure_sortie) {
      return 'status-apres-pause';
    } else if (p.heure_entree && !p.debut_pause) {
      return 'status-present';
    }

    return 'status-absent';
  }

  /**
   * Retour à l'accueil des applications
   */
  goToHome(): void {
    this.stopScanner();
    this.exitFullscreenOnLeave();
    this.router.navigate(['/apps']);
  }

  /**
   * Déconnexion de l'utilisateur
   */
  logout(): void {
    this.stopScanner();
    this.exitFullscreenOnLeave();
    localStorage.clear();
    sessionStorage.clear();
    this.router.navigate(['/home']);
  }

  /**
   * Quitte le mode plein écran à la sortie du scanner
   */
  private async exitFullscreenOnLeave(): Promise<void> {
    if (this.isFullscreen) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        } else if ((document as any).mozCancelFullScreen) {
          await (document as any).mozCancelFullScreen();
        } else if ((document as any).msExitFullscreen) {
          await (document as any).msExitFullscreen();
        }
      } catch (error) {
        console.log('Error exiting fullscreen:', error);
      }
    }
  }
}
