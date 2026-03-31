import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

export interface SmsSendingDialogData {
  employeeId: number;
  employeeName: string;
  employeePhone: string;
  title: string;
  content: string;
}

@Component({
  selector: 'app-sms-sending-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './sms-sending-dialog.component.html',
  styleUrls: ['./sms-sending-dialog.component.scss']
})
export class SmsSendingDialogComponent implements OnInit {
  status: 'sending' | 'success' | 'error' = 'sending';
  errorMessage = '';

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: SmsSendingDialogData,
    private dialogRef: MatDialogRef<SmsSendingDialogComponent>,
    private service: PublicServiceService
  ) {}

  ngOnInit(): void {
    this.sendSms();
  }

  sendSms(): void {
    const payload = {
      title: this.data.title,
      content: this.data.content,
      contacts: [this.data.employeeId]
    };

    this.service.create('rh', 'notifications', payload, true).subscribe({
      next: () => {
        this.status = 'success';
      },
      error: (err) => {
        this.status = 'error';
        this.errorMessage = err?.error?.message || 'Une erreur est survenue lors de l\'envoi';
      }
    });
  }

  close(): void {
    this.dialogRef.close(this.status === 'success');
  }

  retry(): void {
    this.status = 'sending';
    this.errorMessage = '';
    this.sendSms();
  }
}
