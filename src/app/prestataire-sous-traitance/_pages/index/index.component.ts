import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-prestataire-sous-traitance-index',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './index.component.html',
  styleUrl: './index.component.scss',
})
export class PrestataireSousTraitanceIndexComponent {}
