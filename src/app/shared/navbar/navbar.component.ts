import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTooltipModule } from '@angular/material/tooltip';
import { PublicServiceService } from '../services/public/public-service.service';
import { AppSettingsService } from '../services/settings/app-settings.service';
import { ProfileUserComponent } from '../../admin/_dialogs/profile-user/profile-user.component';
import { SendSmsComponent } from '../../admin/_dialogs/send-sms/send-sms.component';
import { EndOfDayAlertComponent } from '../dialogs/end-of-day-alert/end-of-day-alert.component';
import { Subscription, interval } from 'rxjs';

interface Notification {
  type: 'success' | 'warning' | 'info';
  icon: string;
  title: string;
  time: string;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss'],
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule,
    MatBadgeModule,
    MatTooltipModule,
  ],
})
export class NavbarComponent implements OnInit, OnDestroy {
  @Input() sidebarCollapsed = false;
  @Output() menuToggle = new EventEmitter<void>();

  infoUser: any = {};

  // Work time display
  workStartTime = '08:00';
  workEndTime = '17:30';
  companyName = 'GROUPE BETELCOM';
  companyLogo = 'public/logo.png';

  // Countdown timer
  countdownDisplay = '00:00:00';
  countdownStatus: 'working' | 'overtime' | 'ended' = 'working';
  isWorkDay = true;

  // End of day alert system
  private alertCount = 0;
  private maxAlerts = 3;
  private alertIntervalMinutes = 5;
  private alertShown = false;
  private alertTimeout: any;

  private timerSubscription?: Subscription;
  private settingsSubscription?: Subscription;

  notifications: Notification[] = [
    { type: 'success', icon: 'check_circle', title: 'Congé approuvé', time: 'Il y a 5 min' },
    { type: 'warning', icon: 'warning', title: 'Retard signalé', time: 'Il y a 15 min' },
    { type: 'info', icon: 'info', title: 'Nouvelle formation', time: 'Il y a 1h' },
  ];

  constructor(
    private service: PublicServiceService,
    protected router: Router,
    private dialog: MatDialog,
    private appSettings: AppSettingsService
  ) {}

  ngOnInit(): void {
    this.loadUserInfo();
    this.loadSettings();
    this.startCountdownTimer();

    // Subscribe to settings changes
    this.settingsSubscription = this.appSettings.settings$.subscribe(() => {
      this.loadSettings();
    });
  }

  ngOnDestroy(): void {
    this.timerSubscription?.unsubscribe();
    this.settingsSubscription?.unsubscribe();
    if (this.alertTimeout) {
      clearTimeout(this.alertTimeout);
    }
  }

  loadSettings(): void {
    this.workStartTime = this.appSettings.getWorkStartTime();
    this.workEndTime = this.appSettings.getWorkEndTime();
    this.companyName = this.appSettings.getCompanyName();
    this.companyLogo = this.appSettings.get('companyLogo') || 'public/logo.png';
  }

  loadUserInfo(): void {
    if (localStorage.getItem('token')) {
      this.service.getall('auth', 'users/auth').subscribe((res: any) => {
        this.infoUser = res.data || {};
      });
    }
  }

  startCountdownTimer(): void {
    // Update every second
    this.timerSubscription = interval(1000).subscribe(() => {
      this.updateCountdown();
    });
    // Initial update
    this.updateCountdown();
  }

  updateCountdown(): void {
    const now = new Date();
    const currentDay = now.getDay();

    // Check if it's a work day (Monday to Friday)
    this.isWorkDay = currentDay >= 1 && currentDay <= 5;

    if (!this.isWorkDay) {
      this.countdownDisplay = 'Weekend';
      this.countdownStatus = 'ended';
      return;
    }

    // Parse work times
    const [endHour, endMin] = this.workEndTime.split(':').map(Number);
    const [startHour, startMin] = this.workStartTime.split(':').map(Number);

    const workEnd = new Date();
    workEnd.setHours(endHour, endMin, 0, 0);

    const workStart = new Date();
    workStart.setHours(startHour, startMin, 0, 0);

    // Before work starts
    if (now < workStart) {
      const diff = workStart.getTime() - now.getTime();
      this.countdownDisplay = this.formatTime(diff);
      this.countdownStatus = 'working';
      return;
    }

    // Calculate remaining time
    const diff = workEnd.getTime() - now.getTime();

    if (diff > 0) {
      // Still working
      this.countdownDisplay = this.formatTime(diff);
      this.countdownStatus = 'working';
      this.alertShown = false;
    } else if (diff > -3600000) {
      // Overtime (within 1 hour after end)
      this.countdownDisplay = '-' + this.formatTime(Math.abs(diff));
      this.countdownStatus = 'overtime';

      // Trigger end of day alert
      if (!this.alertShown) {
        this.triggerEndOfDayAlert();
      }
    } else {
      // Work day ended
      this.countdownDisplay = 'Terminé';
      this.countdownStatus = 'ended';
    }
  }

  formatTime(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  triggerEndOfDayAlert(): void {
    if (this.alertCount >= this.maxAlerts) {
      // After 3 alerts, just mark as shown
      this.alertShown = true;
      return;
    }

    this.alertShown = true;
    this.alertCount++;

    const dialogRef = this.dialog.open(EndOfDayAlertComponent, {
      width: '450px',
      disableClose: false,
      data: {
        alertNumber: this.alertCount,
        maxAlerts: this.maxAlerts,
        workEndTime: this.workEndTime
      }
    });

    dialogRef.afterClosed().subscribe(() => {
      if (this.alertCount < this.maxAlerts) {
        // Schedule next alert in 5 minutes
        this.alertTimeout = setTimeout(() => {
          this.alertShown = false;
        }, this.alertIntervalMinutes * 60 * 1000);
      }
    });
  }

  onMenuToggle(): void {
    this.menuToggle.emit();
  }

  profileComponent(): void {
    this.dialog.open(ProfileUserComponent, {
      width: '600px',
      maxWidth: '95vw',
    });
  }

  openSmsDialog(): void {
    this.dialog.open(SendSmsComponent, {
      width: '1100px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      panelClass: 'sms-dialog-panel',
    });
  }

  goToSettings(): void {
    this.router.navigate(['/sgrh/account/settings']);
  }

  logout(): void {
    localStorage.clear();
    sessionStorage.clear();
    this.router.navigate(['/auth']);
  }
}
