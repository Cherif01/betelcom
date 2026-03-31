import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

interface AlertData {
  alertNumber: number;
  maxAlerts: number;
  workEndTime: string;
}

@Component({
  selector: 'app-end-of-day-alert',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="end-of-day-alert">
      <div class="alert-icon">
        <mat-icon>{{ alertNumber >= maxAlerts ? 'info' : 'access_time' }}</mat-icon>
      </div>

      <div class="alert-content">
        <h2>{{ alertNumber >= maxAlerts ? 'Information' : 'Fin de journée !' }}</h2>

        <p *ngIf="alertNumber < maxAlerts">
          Votre journée de travail est terminée depuis <strong>{{ workEndTime }}</strong>.
          <br>
          N'oubliez pas de pointer votre sortie.
        </p>

        <p *ngIf="alertNumber >= maxAlerts">
          Votre journée de travail est terminée.
          <br>
          Cette notification ne réapparaîtra plus aujourd'hui.
        </p>

        <div class="alert-badge" *ngIf="alertNumber < maxAlerts">
          <span>Rappel {{ alertNumber }}/{{ maxAlerts }}</span>
        </div>
      </div>

      <div class="alert-actions">
        <button mat-flat-button color="primary" (click)="close()">
          <mat-icon>check</mat-icon>
          Compris
        </button>
      </div>
    </div>
  `,
  styles: [`
    .end-of-day-alert {
      padding: 1.5rem;
      text-align: center;
    }

    .alert-icon {
      width: 80px;
      height: 80px;
      margin: 0 auto 1.5rem;
      background: linear-gradient(135deg, #f97316, #fb923c);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: bounce 1s ease infinite;

      mat-icon {
        font-size: 40px;
        width: 40px;
        height: 40px;
        color: #fff;
      }
    }

    @keyframes bounce {
      0%, 100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-10px);
      }
    }

    .alert-content {
      h2 {
        margin: 0 0 1rem;
        font-size: 1.5rem;
        font-weight: 700;
        color: #1e293b;
      }

      p {
        margin: 0 0 1rem;
        color: #64748b;
        font-size: 0.95rem;
        line-height: 1.6;

        strong {
          color: #f97316;
        }
      }

      .alert-badge {
        display: inline-block;
        padding: 0.25rem 0.75rem;
        background: rgba(239, 68, 68, 0.1);
        color: #ef4444;
        border-radius: 20px;
        font-size: 0.75rem;
        font-weight: 600;
        margin-bottom: 1rem;
      }
    }

    .alert-actions {
      margin-top: 1rem;

      button {
        padding: 0.5rem 2rem;
        font-weight: 600;

        mat-icon {
          margin-right: 0.5rem;
        }
      }
    }
  `]
})
export class EndOfDayAlertComponent {
  alertNumber: number;
  maxAlerts: number;
  workEndTime: string;

  constructor(
    private dialogRef: MatDialogRef<EndOfDayAlertComponent>,
    @Inject(MAT_DIALOG_DATA) public data: AlertData
  ) {
    this.alertNumber = data.alertNumber;
    this.maxAlerts = data.maxAlerts;
    this.workEndTime = data.workEndTime;
  }

  close(): void {
    this.dialogRef.close();
  }
}
