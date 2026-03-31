import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'info' | 'warning' | 'danger';
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatIconModule],
  template: `
    <div class="confirm-dialog">
      <div class="dialog-icon" [class]="data.type || 'info'">
        <mat-icon>{{ getIcon() }}</mat-icon>
      </div>

      <h3 class="dialog-title">{{ data.title }}</h3>
      <p class="dialog-message">{{ data.message }}</p>

      <div class="dialog-actions">
        <button class="btn-cancel" (click)="onCancel()">
          {{ data.cancelText || 'Annuler' }}
        </button>
        <button class="btn-confirm" [class]="data.type || 'info'" (click)="onConfirm()">
          {{ data.confirmText || 'Confirmer' }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .confirm-dialog {
      padding: 32px;
      text-align: center;
      min-width: 320px;
    }

    .dialog-icon {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;

      mat-icon {
        font-size: 32px;
        width: 32px;
        height: 32px;
      }

      &.info {
        background: rgba(59, 130, 246, 0.1);
        mat-icon { color: #3b82f6; }
      }

      &.warning {
        background: rgba(245, 158, 11, 0.1);
        mat-icon { color: #f59e0b; }
      }

      &.danger {
        background: rgba(239, 68, 68, 0.1);
        mat-icon { color: #ef4444; }
      }
    }

    .dialog-title {
      margin: 0 0 12px;
      font-size: 18px;
      font-weight: 600;
      color: #1a202c;
    }

    .dialog-message {
      margin: 0 0 28px;
      font-size: 14px;
      color: #718096;
      line-height: 1.5;
    }

    .dialog-actions {
      display: flex;
      justify-content: center;
      gap: 12px;

      button {
        padding: 12px 28px;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .btn-cancel {
        background: #fff;
        border: 1px solid #e2e8f0;
        color: #4a5568;

        &:hover {
          background: #f7fafc;
          border-color: #cbd5e0;
        }
      }

      .btn-confirm {
        border: none;
        color: #fff;

        &.info {
          background: #3b82f6;
          &:hover { background: #2563eb; }
        }

        &.warning {
          background: #f59e0b;
          &:hover { background: #d97706; }
        }

        &.danger {
          background: #ef4444;
          &:hover { background: #dc2626; }
        }
      }
    }
  `],
})
export class ConfirmDialogComponent {
  constructor(
    private dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData
  ) {}

  getIcon(): string {
    const icons: Record<string, string> = {
      info: 'info',
      warning: 'warning',
      danger: 'delete',
    };
    return icons[this.data.type || 'info'];
  }

  onConfirm(): void {
    this.dialogRef.close(true);
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
