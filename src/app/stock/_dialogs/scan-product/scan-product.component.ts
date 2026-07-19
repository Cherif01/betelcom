import { CommonModule } from '@angular/common';
import { Component, OnDestroy, AfterViewInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Html5Qrcode, Html5QrcodeCameraScanConfig } from 'html5-qrcode';

@Component({
  selector: 'app-scan-product',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './scan-product.component.html',
  styleUrl: './scan-product.component.scss'
})
export class ScanProductComponent implements AfterViewInit, OnDestroy {
  scanner: Html5Qrcode | null = null;
  cameras: { id: string; label: string }[] = [];
  currentCameraId: string | null = null;
  scanning = false;
  starting = false;
  errorMessage = '';
  torchOn = false;
  torchSupported = false;

  constructor(private dialogRef: MatDialogRef<ScanProductComponent>) {}

  async ngAfterViewInit(): Promise<void> {
    try {
      const devices = await Html5Qrcode.getCameras();
      this.cameras = devices.map(d => ({ id: d.id, label: d.label || 'Caméra' }));
      this.currentCameraId = this.pickBackCamera();
      await this.startScan();
    } catch {
      this.errorMessage = "Impossible d'accéder à la caméra. Vérifiez les autorisations du navigateur.";
    }
  }

  private pickBackCamera(): string | null {
    if (!this.cameras.length) return null;
    const back = this.cameras.find(c => /back|rear|environment|arrière/i.test(c.label));
    return (back ?? this.cameras[this.cameras.length - 1]).id;
  }

  async startScan(): Promise<void> {
    if (!this.currentCameraId || this.scanning || this.starting) return;
    this.starting = true;
    this.errorMessage = '';

    if (!this.scanner) this.scanner = new Html5Qrcode('scan-reader');

    const config: Html5QrcodeCameraScanConfig = {
      fps: 10,
      qrbox: { width: 260, height: 260 },
      aspectRatio: 1.0
    };

    try {
      await this.scanner.start(
        { deviceId: { exact: this.currentCameraId } },
        config,
        (decodedText: string) => this.onCodeDecoded(decodedText),
        () => {}
      );
      this.scanning = true;
      this.detectTorchSupport();
    } catch (e: any) {
      this.errorMessage = e?.message || 'Démarrage du scanner impossible.';
    } finally {
      this.starting = false;
    }
  }

  private detectTorchSupport(): void {
    const track = this.getVideoTrack();
    const capabilities: any = track?.getCapabilities?.();
    this.torchSupported = !!capabilities?.torch;
  }

  private getVideoTrack(): MediaStreamTrack | undefined {
    const video = document.querySelector<HTMLVideoElement>('#scan-reader video');
    const stream = video?.srcObject as MediaStream | null;
    return stream?.getVideoTracks()?.[0];
  }

  async toggleTorch(): Promise<void> {
    const track = this.getVideoTrack();
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !this.torchOn } as any] });
      this.torchOn = !this.torchOn;
    } catch {
      this.errorMessage = 'Le flash n\'est pas supporté par cet appareil.';
      this.torchSupported = false;
    }
  }

  async stopScan(): Promise<void> {
    if (this.scanner?.isScanning) {
      try {
        await this.scanner.stop();
        this.scanner.clear();
      } catch {}
    }
    this.scanning = false;
    this.torchOn = false;
  }

  async switchCamera(): Promise<void> {
    if (this.cameras.length < 2) return;
    const idx = this.cameras.findIndex(c => c.id === this.currentCameraId);
    const next = this.cameras[(idx + 1) % this.cameras.length];
    this.currentCameraId = next.id;
    await this.stopScan();
    await this.startScan();
  }

  private onCodeDecoded(text: string): void {
    const code = (text || '').trim();
    if (!code) return;
    this.stopScan().finally(() => this.dialogRef.close(code));
  }

  cancel(): void {
    this.stopScan().finally(() => this.dialogRef.close(null));
  }

  ngOnDestroy(): void {
    this.stopScan();
  }
}
