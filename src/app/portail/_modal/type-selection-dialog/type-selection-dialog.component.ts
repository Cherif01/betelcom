import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-type-selection-dialog',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="type-selection-container">
      <div class="selection-header">
        <h2>Nouvelle Demande</h2>
        <p>Choisissez le type de demande à créer</p>
      </div>

      <div class="selection-options">
        <button class="option-card" (click)="selectType('ACHAT')">
          <div class="option-icon achat">
            <mat-icon>shopping_cart</mat-icon>
          </div>
          <div class="option-content">
            <h3>Demande d'Achat</h3>
            <p>Créer une nouvelle demande d'achat de matériel ou fournitures</p>
          </div>
          <mat-icon class="arrow">chevron_right</mat-icon>
        </button>

        <button class="option-card" (click)="selectType('REQUISITION')">
          <div class="option-icon requisition">
            <mat-icon>receipt_long</mat-icon>
          </div>
          <div class="option-content">
            <h3>Réquisition</h3>
            <p>Créer une réquisition avec montants pour validation</p>
          </div>
          <mat-icon class="arrow">chevron_right</mat-icon>
        </button>
      </div>

      <button class="close-btn" (click)="close()">
        <mat-icon>close</mat-icon>
      </button>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }

    .type-selection-container {
      padding: 0;
      position: relative;
      background: #1e3a5f;
      border-radius: 20px;
      overflow: hidden;
      min-width: 320px;
      max-width: 400px;
    }

    .selection-header {
      padding: 28px 24px 20px;
      text-align: center;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);

      h2 {
        margin: 0 0 8px;
        font-size: 22px;
        font-weight: 700;
        color: #ffffff;
      }

      p {
        margin: 0;
        font-size: 14px;
        color: rgba(255, 255, 255, 0.6);
      }
    }

    .selection-options {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .option-card {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 14px;
      cursor: pointer;
      transition: all 0.3s ease;
      text-align: left;
      width: 100%;

      &:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.2);
        transform: translateX(4px);

        .arrow {
          opacity: 1;
          transform: translateX(0);
        }
      }

      &:active {
        transform: scale(0.98);
      }

      .option-icon {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;

        mat-icon {
          font-size: 24px;
          width: 24px;
          height: 24px;
          color: #ffffff;
        }

        &.achat {
          background: #ff6b35;
          box-shadow: 0 4px 12px rgba(255, 107, 53, 0.3);
        }

        &.requisition {
          background: #0ea5e9;
          box-shadow: 0 4px 12px rgba(14, 165, 233, 0.3);
        }
      }

      .option-content {
        flex: 1;

        h3 {
          margin: 0 0 4px;
          font-size: 16px;
          font-weight: 600;
          color: #ffffff;
        }

        p {
          margin: 0;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.5);
          line-height: 1.4;
        }
      }

      .arrow {
        color: rgba(255, 255, 255, 0.4);
        opacity: 0;
        transform: translateX(-8px);
        transition: all 0.3s ease;
      }
    }

    .close-btn {
      position: absolute;
      top: 16px;
      right: 16px;
      width: 32px;
      height: 32px;
      border: none;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;

      mat-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
        color: rgba(255, 255, 255, 0.6);
      }

      &:hover {
        background: rgba(255, 255, 255, 0.15);

        mat-icon {
          color: #ffffff;
        }
      }
    }
  `]
})
export class TypeSelectionDialogComponent {
  constructor(private dialogRef: MatDialogRef<TypeSelectionDialogComponent>) {}

  selectType(type: 'ACHAT' | 'REQUISITION'): void {
    this.dialogRef.close({ type });
  }

  close(): void {
    this.dialogRef.close();
  }
}
