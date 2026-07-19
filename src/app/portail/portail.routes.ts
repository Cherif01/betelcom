import { Routes } from '@angular/router';
import { IndexComponent } from './_pages/index/index.component';
import { ProcessAchatComponent } from './_pages/process-achat/process-achat.component';
import { AffectationServiceComponent } from './_pages/affectation-service/affectation-service.component';
import { NotificationsComponent } from './_pages/notifications/notifications.component';
import { PaiementListeComponent } from './_pages/paiement-liste/paiement-liste.component';
import { HistoriqueRequisitionComponent } from './_pages/historique-requisition/historique-requisition.component';
import { HelpMeComponent } from './_pages/help-me/help-me.component';
import { MessagerieComponent } from './_pages/messagerie/messagerie.component';
import { MonProfilComponent } from './_pages/mon-profil/mon-profil.component';
import { FicheEmployerComponent } from './_pages/fiche-employer/fiche-employer.component';
import { MonProfilCompletComponent } from './_pages/mon-profil-complet/mon-profil-complet.component';
import { RechercheEmployerComponent } from './_pages/recherche-employer/recherche-employer.component';
import { PaiementFactureComponent } from './_pages/paiement-facture/paiement-facture.component';

export const PORTAIL_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'portail/dashboard',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    component: IndexComponent,
  },
  {
    path: 'notification',
    component: NotificationsComponent,
  },
  {
    path: 'affectation-service',
    component: AffectationServiceComponent,
  },
  {
    path: 'achat-process',
    component: ProcessAchatComponent,
  },
  {
    path: 'paiement-process',
    component: PaiementListeComponent,
  },
  {
    path: 'historique',
    component: HistoriqueRequisitionComponent,
  },
  {
    path: 'messagerie',
    component: MessagerieComponent,
  },
  {
    path: 'support',
    component: HelpMeComponent,
  },
  {
    path: 'mon-profil',
    component: MonProfilComponent,
  },
  {
    path: 'fiche-employer/:id',
    component: FicheEmployerComponent,
  },
  {
    path: 'recherche-employer',
    component: RechercheEmployerComponent,
  },
  {
    path: 'mon-profil-complet',
    component: MonProfilCompletComponent,
  },
  {
    path: 'paiement-facture',
    component: PaiementFactureComponent,
  },
];
