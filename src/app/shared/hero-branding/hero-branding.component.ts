import { Component } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { CommonModule, Location } from '@angular/common'; // il manquait l'import
import { PublicServiceService } from '../services/public/public-service.service';

@Component({
  selector: 'app-hero-branding',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './hero-branding.component.html',
  styleUrls: ['./hero-branding.component.scss'],
})
export class HeroBrandingComponent {
  title = 'BETELCOM';
  currentURL: string = '';

  Stat: any = [];

  constructor(
    public location: Location,
    private router: Router,
    private service: PublicServiceService
  ) {
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd => event instanceof NavigationEnd
        )
      )
      .subscribe((event: NavigationEnd) => {
        this.currentURL = event.urlAfterRedirects || event.url; // ✅ mise à jour correcte
      });

    if (localStorage.getItem('token'))
      // Exemple de données, à remplacer par des données réelles
      this.service
        .getall('rh', 'employees/statistique')
        .subscribe((response: any) => {
          // console.log('Response stat : ', response);
          this.Stat = response.data;
        });
  }
}
