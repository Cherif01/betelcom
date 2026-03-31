import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';

export interface ConfirmActionData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  icon?: string;
  color?: 'primary' | 'success' | 'warning' | 'danger';
  isHtml?: boolean;
}

@Component({
  selector: 'app-confirm-action-dialog',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatButtonModule],
  template: `
    <div class="confirm-dialog" [class]="'theme-' + data.color">
      <!-- Animation cercle -->
      <div class="icon-container">
        <svg class="progress-ring" viewBox="0 0 100 100">
          <circle class="progress-ring-bg" cx="50" cy="50" r="45"/>
          <circle class="progress-ring-fill" cx="50" cy="50" r="45" [class.animate]="isAnimating"/>
        </svg>
        <div class="icon-wrapper" [class.bounce]="isAnimating">
          <mat-icon>{{ data.icon || 'help_outline' }}</mat-icon>
        </div>
      </div>

      <!-- Contenu -->
      <h2 class="title">{{ data.title }}</h2>
      <p class="message" *ngIf="!data.isHtml">{{ data.message }}</p>
      <div class="message-html" *ngIf="data.isHtml" [innerHTML]="data.message"></div>

      <!-- Boutons -->
      <div class="actions">
        <button class="btn btn-cancel" (click)="onCancel()">
          <mat-icon>close</mat-icon>
          {{ data.cancelText || 'NON' }}
        </button>
        <button class="btn btn-confirm" (click)="onConfirm()">
          <mat-icon>check</mat-icon>
          {{ data.confirmText || 'OUI' }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .confirm-dialog {
      padding: 28px;
      text-align: center;
      width: 100%;
      box-sizing: border-box;
    }

    .icon-container {
      position: relative;
      width: 100px;
      height: 100px;
      margin: 0 auto 24px;
    }

    .progress-ring {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
    }

    .progress-ring-bg {
      fill: none;
      stroke: #e5e7eb;
      stroke-width: 6;
    }

    .progress-ring-fill {
      fill: none;
      stroke: var(--theme-color, #10b981);
      stroke-width: 6;
      stroke-linecap: round;
      stroke-dasharray: 283;
      stroke-dashoffset: 283;
      transition: stroke-dashoffset 0.6s ease-out;
    }

    .progress-ring-fill.animate {
      stroke-dashoffset: 0;
    }

    .icon-wrapper {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 60px;
      height: 60px;
      background: var(--theme-bg, rgba(16, 185, 129, 0.1));
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;

      mat-icon {
        font-size: 32px;
        width: 32px;
        height: 32px;
        color: var(--theme-color, #10b981);
      }
    }

    .icon-wrapper.bounce {
      animation: bounce 0.5s ease-out 0.3s;
    }

    @keyframes bounce {
      0%, 100% { transform: translate(-50%, -50%) scale(1); }
      50% { transform: translate(-50%, -50%) scale(1.1); }
    }

    .title {
      font-size: 20px;
      font-weight: 700;
      color: #1f2937;
      margin: 0 0 8px;
    }

    .message {
      font-size: 14px;
      color: #6b7280;
      margin: 0 0 28px;
      line-height: 1.5;
    }

    .message-html {
      font-size: 14px;
      color: #6b7280;
      margin: 0 0 24px;
      line-height: 1.6;
      text-align: left;
      width: 100%;

      .confirm-content {
        width: 100%;
      }

      .intro-text {
        margin: 0 0 16px;
        color: #374151;
      }

      .section-title {
        font-weight: 600;
        color: #374151;
        margin: 0 0 12px;
      }

      .note-text {
        color: #6b7280;
        font-size: 12px;
        margin: 16px 0 0;
      }

      // Warning box (jaune)
      .warning-box {
        background: #fef3c7;
        border: 1px solid #fcd34d;
        border-radius: 10px;
        padding: 14px 16px;
        margin-bottom: 16px;

        .warning-title {
          color: #92400e;
          font-weight: 600;
          margin: 0 0 6px;
          font-size: 14px;
        }

        .warning-text {
          color: #78350f;
          font-size: 13px;
          margin: 0;
        }
      }

      // Danger box (rouge)
      .danger-box {
        background: #fef2f2;
        border: 1px solid #fecaca;
        border-radius: 10px;
        padding: 14px 16px;
        margin-bottom: 16px;

        .danger-title {
          color: #dc2626;
          font-weight: 600;
          margin: 0 0 10px;
          font-size: 14px;
        }

        .danger-list {
          margin: 0;
          padding-left: 20px;
          color: #7f1d1d;

          li {
            margin: 6px 0;
            font-size: 13px;
          }
        }
      }

      // Recap box
      .recap-box {
        background: #f9fafb;
        border-radius: 10px;
        padding: 14px 16px;
        border: 1px solid #e5e7eb;

        .recap-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 0;

          &:not(:last-child) {
            border-bottom: 1px solid #e5e7eb;
          }

          &.net-row {
            padding-top: 12px;
            border-top: 2px dashed #d1d5db;
            margin-top: 4px;
          }

          .recap-label {
            color: #6b7280;
            font-size: 13px;
          }

          .recap-value {
            font-weight: 600;
            font-size: 14px;

            &.positive { color: #059669; }
            &.negative { color: #dc2626; }
            &.net {
              color: #1d4ed8;
              font-size: 16px;
              font-weight: 700;
            }
          }
        }
      }
    }

    .actions {
      display: flex;
      gap: 12px;
      justify-content: center;
    }

    .btn {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 28px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 600;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;

      mat-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
      }
    }

    .btn-cancel {
      background: #f3f4f6;
      color: #6b7280;

      &:hover {
        background: #e5e7eb;
        color: #374151;
      }
    }

    .btn-confirm {
      background: var(--theme-color, #10b981);
      color: white;
      box-shadow: 0 4px 12px var(--theme-shadow, rgba(16, 185, 129, 0.3));

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 16px var(--theme-shadow, rgba(16, 185, 129, 0.4));
      }
    }

    /* Thèmes de couleur */
    .theme-success {
      --theme-color: #10b981;
      --theme-bg: rgba(16, 185, 129, 0.1);
      --theme-shadow: rgba(16, 185, 129, 0.3);
    }

    .theme-primary {
      --theme-color: #3b82f6;
      --theme-bg: rgba(59, 130, 246, 0.1);
      --theme-shadow: rgba(59, 130, 246, 0.3);
    }

    .theme-warning {
      --theme-color: #f59e0b;
      --theme-bg: rgba(245, 158, 11, 0.1);
      --theme-shadow: rgba(245, 158, 11, 0.3);
    }

    .theme-danger {
      --theme-color: #ef4444;
      --theme-bg: rgba(239, 68, 68, 0.1);
      --theme-shadow: rgba(239, 68, 68, 0.3);
    }
  `]
})
export class ConfirmActionDialogComponent {
  isAnimating = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: ConfirmActionData,
    private dialogRef: MatDialogRef<ConfirmActionDialogComponent>
  ) {
    // Lancer l'animation après un court délai
    setTimeout(() => {
      this.isAnimating = true;
    }, 100);
  }

  onConfirm(): void {
    this.dialogRef.close(true);
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
