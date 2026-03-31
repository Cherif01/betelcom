import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { FilialeService, Filiale } from '../../_services/filiale.service';

@Component({
  selector: 'app-filiales-select',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './filiales-select.component.html',
  styleUrl: './filiales-select.component.scss',
})
export class FilialesSelectComponent implements OnInit {
  filiales: Filiale[] = [];
  currentYear = new Date().getFullYear();

  constructor(
    private filialeService: FilialeService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.filiales = this.filialeService.filiales;
  }

  selectFiliale(filiale: Filiale): void {
    this.filialeService.selectFiliale(filiale);
    this.router.navigate(['/projet/dashboard']);
  }

  goBack(): void {
    this.router.navigate(['/apps']);
  }
}
