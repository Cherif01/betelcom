import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="access-denied-dialog">
      <div class="dialog-icon">
        <mat-icon>lock</mat-icon>
      </div>
      <h2>Accès Refusé</h2>
      <p>{{ message }}</p>
      <div class="dialog-info">
        <mat-icon>info</mat-icon>
        <span>Contactez votre administrateur pour obtenir les permissions nécessaires.</span>
      </div>
      <button mat-flat-button color="primary" (click)="close()">
        Compris
      </button>
    </div>
  `,
  styles: [`
    .access-denied-dialog {
      text-align: center;
      padding: 24px;
      max-width: 360px;
    }

    .dialog-icon {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 20px;

      mat-icon {
        font-size: 40px;
        width: 40px;
        height: 40px;
        color: #ef4444;
      }
    }

    h2 {
      font-size: 20px;
      font-weight: 600;
      color: #1e293b;
      margin: 0 0 12px 0;
    }

    p {
      font-size: 14px;
      color: #64748b;
      margin: 0 0 20px 0;
      line-height: 1.5;
    }

    .dialog-info {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 16px;
      background: #f8fafc;
      border-radius: 10px;
      margin-bottom: 20px;
      text-align: left;

      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        color: #3b82f6;
        flex-shrink: 0;
        margin-top: 2px;
      }

      span {
        font-size: 12px;
        color: #64748b;
        line-height: 1.4;
      }
    }

    button {
      width: 100%;
      height: 44px;
      border-radius: 10px;
      font-weight: 500;
    }
  `]
})
export class AccessDeniedComponent {
  message: string;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { message?: string },
    private dialogRef: MatDialogRef<AccessDeniedComponent>
  ) {
    this.message = data?.message || 'Vos accès ne vous permettent pas d\'effectuer cette opération.';
  }

  close(): void {
    this.dialogRef.close();
  }
}
