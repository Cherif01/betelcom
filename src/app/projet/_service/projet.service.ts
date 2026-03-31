import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, delay } from 'rxjs';
import {
  Projet,
  Etape,
  SousEtape,
  Tache,
  StatutProjet,
  StatutTache,
  TypeProjet,
  HistoriqueProjet,
} from '../_models/projet.model';

@Injectable({
  providedIn: 'root',
})
export class ProjetService {
  private projetsSubject = new BehaviorSubject<Projet[]>([]);
  public projets$ = this.projetsSubject.asObservable();

  private tachesSubject = new BehaviorSubject<Tache[]>([]);
  public taches$ = this.tachesSubject.asObservable();

  // Mock data
  private mockProjets: Projet[] = [
    {
      id: 1,
      reference: 'PRJ-2024-001',
      libelle: 'Migration Infrastructure Cloud',
      type: 'infrastructure',
      description: 'Migration complète de l\'infrastructure vers le cloud AWS',
      dateDebut: '2024-01-15',
      dateFin: '2024-06-30',
      statut: 'en_cours',
      progression: 45,
      budget: 50000000,
      responsable: { id: 1, name: 'Jean Dupont' },
      equipe: [
        { id: 1, name: 'Jean Dupont' },
        { id: 2, name: 'Marie Martin' },
        { id: 3, name: 'Pierre Durand' },
      ],
      etapes: [
        {
          id: 1,
          projetId: 1,
          libelle: 'Analyse et planification',
          description: 'Analyse de l\'infrastructure existante',
          ordre: 1,
          statut: 'termine',
          progression: 100,
          sousEtapes: [
            {
              id: 1,
              etapeId: 1,
              libelle: 'Audit infrastructure actuelle',
              ordre: 1,
              statut: 'termine',
              completePar: { id: 1, name: 'Jean Dupont' },
              completeLe: '2024-01-20',
              createdAt: '2024-01-15',
              updatedAt: '2024-01-20',
            },
            {
              id: 2,
              etapeId: 1,
              libelle: 'Documentation des besoins',
              ordre: 2,
              statut: 'termine',
              completePar: { id: 2, name: 'Marie Martin' },
              completeLe: '2024-01-25',
              createdAt: '2024-01-15',
              updatedAt: '2024-01-25',
            },
          ],
          createdAt: '2024-01-15',
          updatedAt: '2024-01-25',
        },
        {
          id: 2,
          projetId: 1,
          libelle: 'Configuration Cloud',
          description: 'Mise en place de l\'environnement AWS',
          ordre: 2,
          statut: 'en_cours',
          progression: 60,
          sousEtapes: [
            {
              id: 3,
              etapeId: 2,
              libelle: 'Création des VPC',
              ordre: 1,
              statut: 'termine',
              createdAt: '2024-02-01',
              updatedAt: '2024-02-10',
            },
            {
              id: 4,
              etapeId: 2,
              libelle: 'Configuration des services',
              ordre: 2,
              statut: 'en_cours',
              assigneA: { id: 3, name: 'Pierre Durand' },
              createdAt: '2024-02-01',
              updatedAt: '2024-02-15',
            },
          ],
          createdAt: '2024-02-01',
          updatedAt: '2024-02-15',
        },
        {
          id: 3,
          projetId: 1,
          libelle: 'Migration des données',
          description: 'Transfert des données vers le cloud',
          ordre: 3,
          statut: 'a_faire',
          progression: 0,
          sousEtapes: [],
          createdAt: '2024-02-01',
          updatedAt: '2024-02-01',
        },
      ],
      createdAt: '2024-01-15',
      updatedAt: '2024-02-15',
    },
    {
      id: 2,
      reference: 'PRJ-2024-002',
      libelle: 'Application Mobile RH',
      type: 'developpement',
      description: 'Développement d\'une application mobile pour la gestion RH',
      dateDebut: '2024-02-01',
      dateFin: '2024-08-31',
      statut: 'en_cours',
      progression: 25,
      budget: 30000000,
      responsable: { id: 2, name: 'Marie Martin' },
      equipe: [
        { id: 2, name: 'Marie Martin' },
        { id: 4, name: 'Sophie Bernard' },
      ],
      etapes: [],
      createdAt: '2024-02-01',
      updatedAt: '2024-02-20',
    },
    {
      id: 3,
      reference: 'PRJ-2024-003',
      libelle: 'Formation Équipe Technique',
      type: 'formation',
      description: 'Programme de formation sur les nouvelles technologies',
      dateDebut: '2024-03-01',
      dateFin: '2024-04-30',
      statut: 'planifie',
      progression: 0,
      responsable: { id: 1, name: 'Jean Dupont' },
      etapes: [],
      createdAt: '2024-02-20',
      updatedAt: '2024-02-20',
    },
  ];

  private mockTaches: Tache[] = [
    {
      id: 1,
      projetId: 1,
      libelle: 'Configurer le réseau VPN',
      description: 'Mise en place du VPN site-to-site',
      priorite: 'haute',
      dateDebut: '2024-02-15',
      dateFin: '2024-02-28',
      statut: 'en_cours',
      assigneA: { id: 3, name: 'Pierre Durand' },
      sousTaches: [
        {
          id: 11,
          projetId: 1,
          parentId: 1,
          libelle: 'Commander les équipements',
          priorite: 'haute',
          statut: 'termine',
          createdAt: '2024-02-15',
          updatedAt: '2024-02-18',
        },
        {
          id: 12,
          projetId: 1,
          parentId: 1,
          libelle: 'Configurer le routeur',
          priorite: 'haute',
          statut: 'en_cours',
          createdAt: '2024-02-15',
          updatedAt: '2024-02-20',
        },
      ],
      createdAt: '2024-02-15',
      updatedAt: '2024-02-20',
    },
    {
      id: 2,
      projetId: 1,
      libelle: 'Documenter l\'architecture',
      priorite: 'normale',
      statut: 'a_faire',
      assigneA: { id: 2, name: 'Marie Martin' },
      createdAt: '2024-02-10',
      updatedAt: '2024-02-10',
    },
    {
      id: 3,
      projetId: 2,
      libelle: 'Design des maquettes UI/UX',
      priorite: 'haute',
      statut: 'en_cours',
      assigneA: { id: 4, name: 'Sophie Bernard' },
      createdAt: '2024-02-05',
      updatedAt: '2024-02-15',
    },
  ];

  private nextProjetId = 4;
  private nextEtapeId = 10;
  private nextSousEtapeId = 10;
  private nextTacheId = 20;

  constructor() {
    this.projetsSubject.next(this.mockProjets);
    this.tachesSubject.next(this.mockTaches);
  }

  // ==================== PROJETS ====================

  getProjets(): Observable<Projet[]> {
    return of(this.mockProjets).pipe(delay(300));
  }

  getProjetById(id: number): Observable<Projet | undefined> {
    const projet = this.mockProjets.find(p => p.id === id);
    return of(projet).pipe(delay(200));
  }

  createProjet(data: Partial<Projet>): Observable<Projet> {
    const newProjet: Projet = {
      id: this.nextProjetId++,
      reference: `PRJ-${new Date().getFullYear()}-${String(this.nextProjetId).padStart(3, '0')}`,
      libelle: data.libelle || '',
      type: data.type || 'autre',
      description: data.description || '',
      dateDebut: data.dateDebut || new Date().toISOString(),
      dateFin: data.dateFin || new Date().toISOString(),
      statut: 'brouillon',
      progression: 0,
      budget: data.budget,
      responsable: data.responsable,
      equipe: data.equipe || [],
      etapes: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.mockProjets.push(newProjet);
    this.projetsSubject.next([...this.mockProjets]);
    return of(newProjet).pipe(delay(300));
  }

  updateProjet(id: number, data: Partial<Projet>): Observable<Projet> {
    const index = this.mockProjets.findIndex(p => p.id === id);
    if (index !== -1) {
      this.mockProjets[index] = {
        ...this.mockProjets[index],
        ...data,
        updatedAt: new Date().toISOString(),
      };
      this.projetsSubject.next([...this.mockProjets]);
      return of(this.mockProjets[index]).pipe(delay(300));
    }
    throw new Error('Projet non trouvé');
  }

  deleteProjet(id: number): Observable<boolean> {
    const index = this.mockProjets.findIndex(p => p.id === id);
    if (index !== -1) {
      this.mockProjets.splice(index, 1);
      this.projetsSubject.next([...this.mockProjets]);
      return of(true).pipe(delay(300));
    }
    return of(false).pipe(delay(300));
  }

  updateProjetStatut(id: number, statut: StatutProjet): Observable<Projet> {
    return this.updateProjet(id, { statut });
  }

  // ==================== ÉTAPES ====================

  addEtape(projetId: number, data: Partial<Etape>): Observable<Etape> {
    const projet = this.mockProjets.find(p => p.id === projetId);
    if (!projet) throw new Error('Projet non trouvé');

    const newEtape: Etape = {
      id: this.nextEtapeId++,
      projetId,
      libelle: data.libelle || '',
      description: data.description,
      ordre: projet.etapes.length + 1,
      dateDebut: data.dateDebut,
      dateFin: data.dateFin,
      statut: 'a_faire',
      progression: 0,
      sousEtapes: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    projet.etapes.push(newEtape);
    this.updateProjetProgression(projetId);
    this.projetsSubject.next([...this.mockProjets]);
    return of(newEtape).pipe(delay(300));
  }

  updateEtape(projetId: number, etapeId: number, data: Partial<Etape>): Observable<Etape> {
    const projet = this.mockProjets.find(p => p.id === projetId);
    if (!projet) throw new Error('Projet non trouvé');

    const etape = projet.etapes.find(e => e.id === etapeId);
    if (!etape) throw new Error('Étape non trouvée');

    Object.assign(etape, data, { updatedAt: new Date().toISOString() });
    this.updateProjetProgression(projetId);
    this.projetsSubject.next([...this.mockProjets]);
    return of(etape).pipe(delay(300));
  }

  deleteEtape(projetId: number, etapeId: number): Observable<boolean> {
    const projet = this.mockProjets.find(p => p.id === projetId);
    if (!projet) return of(false);

    const index = projet.etapes.findIndex(e => e.id === etapeId);
    if (index !== -1) {
      projet.etapes.splice(index, 1);
      // Réordonner les étapes
      projet.etapes.forEach((e, i) => e.ordre = i + 1);
      this.updateProjetProgression(projetId);
      this.projetsSubject.next([...this.mockProjets]);
      return of(true).pipe(delay(300));
    }
    return of(false);
  }

  // ==================== SOUS-ÉTAPES ====================

  addSousEtape(projetId: number, etapeId: number, data: Partial<SousEtape>): Observable<SousEtape> {
    const projet = this.mockProjets.find(p => p.id === projetId);
    if (!projet) throw new Error('Projet non trouvé');

    const etape = projet.etapes.find(e => e.id === etapeId);
    if (!etape) throw new Error('Étape non trouvée');

    const newSousEtape: SousEtape = {
      id: this.nextSousEtapeId++,
      etapeId,
      libelle: data.libelle || '',
      description: data.description,
      ordre: etape.sousEtapes.length + 1,
      dateDebut: data.dateDebut,
      dateFin: data.dateFin,
      statut: 'a_faire',
      assigneA: data.assigneA,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    etape.sousEtapes.push(newSousEtape);
    this.updateEtapeProgression(etape);
    this.updateProjetProgression(projetId);
    this.projetsSubject.next([...this.mockProjets]);
    return of(newSousEtape).pipe(delay(300));
  }

  completeSousEtape(
    projetId: number,
    etapeId: number,
    sousEtapeId: number,
    utilisateur: { id: number; name: string }
  ): Observable<SousEtape> {
    const projet = this.mockProjets.find(p => p.id === projetId);
    if (!projet) throw new Error('Projet non trouvé');

    const etape = projet.etapes.find(e => e.id === etapeId);
    if (!etape) throw new Error('Étape non trouvée');

    const sousEtape = etape.sousEtapes.find(s => s.id === sousEtapeId);
    if (!sousEtape) throw new Error('Sous-étape non trouvée');

    sousEtape.statut = 'termine';
    sousEtape.completePar = utilisateur;
    sousEtape.completeLe = new Date().toISOString();
    sousEtape.updatedAt = new Date().toISOString();

    this.updateEtapeProgression(etape);
    this.updateProjetProgression(projetId);
    this.projetsSubject.next([...this.mockProjets]);
    return of(sousEtape).pipe(delay(300));
  }

  // ==================== TÂCHES (Mode libre) ====================

  getTachesByProjet(projetId: number): Observable<Tache[]> {
    const taches = this.mockTaches.filter(t => t.projetId === projetId && !t.parentId);
    return of(taches).pipe(delay(200));
  }

  addTache(data: Partial<Tache>): Observable<Tache> {
    const newTache: Tache = {
      id: this.nextTacheId++,
      projetId: data.projetId!,
      parentId: data.parentId,
      libelle: data.libelle || '',
      description: data.description,
      priorite: data.priorite || 'normale',
      dateDebut: data.dateDebut,
      dateFin: data.dateFin,
      statut: 'a_faire',
      assigneA: data.assigneA,
      sousTaches: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (data.parentId) {
      // C'est une sous-tâche
      const parentTache = this.mockTaches.find(t => t.id === data.parentId);
      if (parentTache) {
        if (!parentTache.sousTaches) parentTache.sousTaches = [];
        parentTache.sousTaches.push(newTache);
      }
    }

    this.mockTaches.push(newTache);
    this.tachesSubject.next([...this.mockTaches]);
    return of(newTache).pipe(delay(300));
  }

  updateTache(id: number, data: Partial<Tache>): Observable<Tache> {
    const tache = this.mockTaches.find(t => t.id === id);
    if (!tache) throw new Error('Tâche non trouvée');

    Object.assign(tache, data, { updatedAt: new Date().toISOString() });
    this.tachesSubject.next([...this.mockTaches]);
    return of(tache).pipe(delay(300));
  }

  completeTache(id: number, utilisateur: { id: number; name: string }): Observable<Tache> {
    return this.updateTache(id, {
      statut: 'termine',
      completePar: utilisateur,
      completeLe: new Date().toISOString(),
    });
  }

  deleteTache(id: number): Observable<boolean> {
    const index = this.mockTaches.findIndex(t => t.id === id);
    if (index !== -1) {
      this.mockTaches.splice(index, 1);
      this.tachesSubject.next([...this.mockTaches]);
      return of(true).pipe(delay(300));
    }
    return of(false);
  }

  // ==================== HELPERS ====================

  private updateEtapeProgression(etape: Etape): void {
    if (etape.sousEtapes.length === 0) {
      etape.progression = etape.statut === 'termine' ? 100 : 0;
    } else {
      const terminees = etape.sousEtapes.filter(s => s.statut === 'termine').length;
      etape.progression = Math.round((terminees / etape.sousEtapes.length) * 100);
    }

    // Mettre à jour le statut de l'étape
    if (etape.progression === 100) {
      etape.statut = 'termine';
    } else if (etape.progression > 0) {
      etape.statut = 'en_cours';
    }
  }

  private updateProjetProgression(projetId: number): void {
    const projet = this.mockProjets.find(p => p.id === projetId);
    if (!projet || projet.etapes.length === 0) return;

    const totalProgression = projet.etapes.reduce((sum, e) => sum + e.progression, 0);
    projet.progression = Math.round(totalProgression / projet.etapes.length);

    // Mettre à jour le statut du projet
    if (projet.progression === 100) {
      projet.statut = 'termine';
    } else if (projet.progression > 0 && projet.statut === 'planifie') {
      projet.statut = 'en_cours';
    }
  }

  generateReference(): string {
    return `PRJ-${new Date().getFullYear()}-${String(this.nextProjetId).padStart(3, '0')}`;
  }

  // Stats pour le dashboard
  getStats(): Observable<{
    totalProjets: number;
    projetsEnCours: number;
    projetsTermines: number;
    tachesEnRetard: number;
  }> {
    const stats = {
      totalProjets: this.mockProjets.length,
      projetsEnCours: this.mockProjets.filter(p => p.statut === 'en_cours').length,
      projetsTermines: this.mockProjets.filter(p => p.statut === 'termine').length,
      tachesEnRetard: this.mockTaches.filter(t => {
        if (t.dateFin && t.statut !== 'termine') {
          return new Date(t.dateFin) < new Date();
        }
        return false;
      }).length,
    };
    return of(stats).pipe(delay(200));
  }
}
