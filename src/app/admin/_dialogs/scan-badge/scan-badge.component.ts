import { CommonModule } from '@angular/common';
import { Component, EventEmitter, OnDestroy, Output } from '@angular/core';
import { Html5Qrcode } from 'html5-qrcode';

@Component({
  selector: 'app-scan-badge',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './scan-badge.component.html',
  styleUrl: './scan-badge.component.scss',
})
export class ScanBadgeComponent implements OnDestroy {
  @Output() codeScanned = new EventEmitter<string>();

  html5QrCode: Html5Qrcode | null = null;
  loading = false;
  currentCameraId: string | null = null;
  cameras: string[] = [];

  async startScan() {
    this.loading = true;

    if (!this.html5QrCode) {
      this.html5QrCode = new Html5Qrcode('reader');
    }
    try {
      const devices = await Html5Qrcode.getCameras();
      if (devices && devices.length > 0) {
        this.cameras = devices.map((d) => d.id);
        this.currentCameraId = this.currentCameraId || this.cameras[0];

        let lastErrorTime = 0;

        await this.html5QrCode.start(
          { deviceId: { exact: this.currentCameraId } },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText: string) => {
            this.stopScan();
            this.codeScanned.emit(decodedText);
          },
          (error) => {
            const now = Date.now();
            if (now - lastErrorTime > 2000) {
              // Affiche une seule erreur toutes les 2 secondes
              console.warn('Erreur de scan :', error);
              lastErrorTime = now;
            }
          }
        );
      }
    } catch (err) {
      console.error('Erreur d’accès caméra :', err);
    } finally {
      this.loading = false;
    }
  }

  async stopScan() {
    if (this.html5QrCode?.isScanning) {
      await this.html5QrCode.stop();
      this.html5QrCode.clear();
    }
  }

  switchCamera() {
    if (this.cameras.length > 1) {
      const index = this.cameras.indexOf(this.currentCameraId!);
      const nextIndex = (index + 1) % this.cameras.length;
      this.currentCameraId = this.cameras[nextIndex];
      this.stopScan().then(() => this.startScan());
    }
  }

  ngOnDestroy(): void {
    this.stopScan();
  }
}
