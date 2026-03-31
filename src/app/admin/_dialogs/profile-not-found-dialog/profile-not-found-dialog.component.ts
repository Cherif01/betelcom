import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ProfileNotFoundDialogData {
  scannedCode: string;
}

@Component({
  selector: 'app-profile-not-found-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './profile-not-found-dialog.component.html',
  styleUrl: './profile-not-found-dialog.component.scss',
})
export class ProfileNotFoundDialogComponent {
  constructor(
    private dialogRef: MatDialogRef<ProfileNotFoundDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ProfileNotFoundDialogData
  ) {}

  onClose(): void {
    this.dialogRef.close();
  }
}
