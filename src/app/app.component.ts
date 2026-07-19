import { Component } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ConnectivityServiceService } from './shared/services/connectivity/connectivity-service.service';
import { Location } from '@angular/common';
import { SHARED_IMPORTS } from './shared/shared-imports';
import { SpinnerComponent } from './shared/spinner/spinner.component';
import { ToastrComponent } from './shared/components/toastr/toastr.component';
import printJS from 'print-js';

@Component({
  selector: 'app-root',
  imports: [SHARED_IMPORTS, SpinnerComponent, ToastrComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  title = 'Systeme de gestion RH';
  canShowMenu = true;

  constructor(
    public location: Location,
    private router: Router,
    private connectionService: ConnectivityServiceService
  ) {
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd => event instanceof NavigationEnd
        )
      )
      .subscribe((event: NavigationEnd) => {
        const hiddenUrls = ['/auth', '/auth/login', '/home', '/scan-presence']; // Ajout de /home
        const currentUrl = event.urlAfterRedirects || event.url;

        // Masquer le menu si l'URL fait partie de hiddenUrls
        // OU commence par /home (utile si tu as /home/login, /home/register, etc.)
        this.canShowMenu =
          !hiddenUrls.includes(currentUrl) && !currentUrl.startsWith('/home');
      });
  }

  ngOnInit(): void {
    this.checkConnection();
  }

  // Vérification de la connexion dès le chargement du composant
  checkConnection() {
    if (!this.connectionService.isOnline()) {
      // Si l'utilisateur est hors ligne, redirection vers la page "not-found"
      this.router.navigate(['/not-found']);
    }
  }
}

export function printFacture(): void {
  // Récupère toutes les <link rel="stylesheet"> actuellement chargées (Angular, Bootstrap, Material, etc.)
  const cssHrefs = Array.from(
    document.querySelectorAll('link[rel="stylesheet"]')
  )
    .map((l: any) => l.href)
    .filter(Boolean);

  // (Optionnel) Si tu utilises les ligatures Material Icons via Google Fonts :
  // cssHrefs.push('https://fonts.googleapis.com/icon?family=Material+Icons');

  printJS({
    printable: 'print-content', // l'ID de ton container
    type: 'html',
    // 1) Copie les <style> de l'appli (styles de composant Angular inclus)
    scanStyles: true,
    // 2) Charge explicitement les CSS distantes/externes (Bootstrap, styles.css, thème Material…)
    css: cssHrefs,
    // 3) Ne touche pas au layout : pas de styles agressifs ici.
    //    Tu peux juste mettre des micro-ajustements print (ou mieux: dans ton SCSS @media print)
    style: `
      @page { size: A4; margin: 12mm; }
      html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print { display: none !important; }
    `,
    // (facultatif) Ajuste le titre de l’onglet d’impression
    documentTitle: 'Facture de retrait',
  });
}

export function convertObjectInFormData(tab: any) {
  const formData = new FormData();

  for (const key in tab) {
    if (tab.hasOwnProperty(key)) {
      const value = tab[key];

      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          formData.append(key, value[i]);
        }
      } else if (typeof value === 'object' && value !== null) {
        const nestedFormData = convertObjectInFormData(value);
        nestedFormData.forEach((nestedValue, nestedKey) => {
          formData.append(key + '.' + nestedKey, nestedValue);
        });
      } else {
        formData.append(key, value);
      }
    }
  }

  return formData;
}

export function imprimerDiv(divToPrint: any): void {
  // let printContents = this.divToPrint.nativeElement.innerHTML;
  let printContents = divToPrint;
  let styles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((node) => node.outerHTML)
    .join('');
  let iframe: any = document.createElement('iframe');
  iframe.style.display = 'none';
  document.body.appendChild(iframe);
  let iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
  iframeDoc.open();
  iframeDoc.write(
    '<html><head><title>Impression</title>' +
      styles +
      '</head><body>' +
      printContents +
      '</body></html>'
  );
  iframeDoc.close();
  iframe.onload = function () {
    iframe.contentWindow.print();
    document.body.removeChild(iframe);
  };
}

export function impressionPersonnaliser(divToPrint: any): void {
  let printContents = divToPrint;

  // Récupérer les styles globaux
  let styles = Array.from(document.styleSheets)
    .map((styleSheet) => {
      try {
        return Array.from(styleSheet.cssRules)
          .map((rule) => rule.cssText)
          .join('');
      } catch (e) {
        return ''; // Ignore les erreurs CORS
      }
    })
    .join('');

  // Ajouter le logo (ajuste le chemin si nécessaire)
  let logoUrl = 'assets/logo.png'; // Assurez-vous que le fichier est bien dans src/assets/

  let iframe: any = document.createElement('iframe');
  iframe.style.display = 'none';
  document.body.appendChild(iframe);

  let iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
  iframeDoc.open();
  iframeDoc.write(`
    <html>
      <head>
        <title>Impression</title>
        <style>
          ${styles}
          .logo {display: block; }
        </style>
      </head>
      <body>
        ${printContents}
      </body>
    </html>
  `);
  iframeDoc.close();

  iframe.onload = function () {
    setTimeout(() => {
      iframe.contentWindow.print();
      document.body.removeChild(iframe);
    }, 500);
  };
}
