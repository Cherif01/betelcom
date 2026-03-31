import { Component, Inject, PLATFORM_ID, OnInit } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-view-bulletin',
  imports: [SHARED_IMPORTS],
  templateUrl: './view-bulletin.component.html',
  styleUrl: './view-bulletin.component.scss',
})
export class ViewBulletinComponent implements OnInit {
  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    @Inject(MAT_DIALOG_DATA) public data: { id: number },
    private service: PublicServiceService
  ) {}

  personnel: any = null;

  entreprise = {
    nom: 'BETELCOM',
    logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQBvFLi_yXme-mi47hgJBiKIOyPyMYVG6rFf09ATBq4pIcTlD8vOpLzgCToTMoaVaZiv18&usqp=CAU',
    adresse: 'Immeuble Business Center, Conakry, Guinée',
    telephone: '+224 620 11 22 33',
    email: 'contact@betelcom.com',
  };

  elementsSalaire: any[] = [];
  cotisations: any[] = [];

  ngOnInit(): void {
    this.loadEmploye();
  }

  Employe: any = [];
  loadEmploye() {
    this.service.getInURL('rh', 'employees', this.data.id).subscribe({
      next: (res: any) => {
        this.Employe = res.data;
      },
      error: (err) => {
        console.error('Erreur chargement employé', err);
      },
    });
  }

  get brut(): number {
    return this.elementsSalaire.reduce((s, e) => s + e.montant, 0);
  }
  get totalCotisations(): number {
    return this.cotisations.reduce((s, c) => s + c.montant, 0);
  }
  get net(): number {
    return this.brut - this.totalCotisations;
  }

  printBulletin() {
    const printContents = document.getElementById('print-section')?.innerHTML;
    const popupWin = window.open('', '_blank', 'width=900,height=650');
    popupWin?.document.write(`
    <html>
      <head>
        <title>Bulletin de paie</title>
        <link rel="stylesheet" type="text/css" href="styles.css">
      </head>
      <body onload="window.print(); window.close();">
        ${printContents}
      </body>
    </html>
  `);
    popupWin?.document.close();
  }
}
