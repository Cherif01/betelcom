import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-portail-footer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './portail-footer.component.html',
  styleUrl: './portail-footer.component.scss',
})
export class PortailFooterComponent {
  currentYear = new Date().getFullYear();
  version = '1.0.0';
}
