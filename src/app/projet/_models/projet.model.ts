// Interfaces pour la gestion de projet

export interface Projet {
  id: number;
  reference: string;
  libelle: string;
  type: TypeProjet;
  description: string;
  dateDebut: Date | string;
  dateFin: Date | string;
  statut: StatutProjet;
  progression: number;
  budget?: number;
  responsable?: Utilisateur;
  equipe?: Utilisateur[];
  etapes: Etape[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface Etape {
  id: number;
  projetId: number;
  libelle: string;
  description?: string;
  ordre: number;
  dateDebut?: Date | string;
  dateFin?: Date | string;
  statut: StatutTache;
  progression: number;
  sousEtapes: SousEtape[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface SousEtape {
  id: number;
  etapeId: number;
  libelle: string;
  description?: string;
  ordre: number;
  dateDebut?: Date | string;
  dateFin?: Date | string;
  statut: StatutTache;
  assigneA?: Utilisateur;
  completePar?: Utilisateur;
  completeLe?: Date | string;
  commentaire?: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface Tache {
  id: number;
  projetId: number;
  parentId?: number; // Pour les sous-tâches
  libelle: string;
  description?: string;
  priorite: PrioriteTache;
  dateDebut?: Date | string;
  dateFin?: Date | string;
  dateEcheance?: Date | string;
  tempsEstime?: number; // En heures
  statut: StatutTache;
  assigneA?: Utilisateur;
  completePar?: Utilisateur;
  completeLe?: Date | string;
  sousTaches?: Tache[];
  commentaires?: Commentaire[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface Commentaire {
  id: number;
  tacheId: number;
  utilisateur: Utilisateur;
  contenu: string;
  createdAt: Date | string;
}

export interface Utilisateur {
  id: number;
  name: string;
  email?: string;
  avatar?: string;
}

export interface HistoriqueProjet {
  id: number;
  projetId: number;
  action: string;
  description: string;
  utilisateur: Utilisateur;
  createdAt: Date | string;
}

// Enums
export type TypeProjet =
  | 'developpement'
  | 'infrastructure'
  | 'maintenance'
  | 'formation'
  | 'audit'
  | 'autre';

export type StatutProjet =
  | 'brouillon'
  | 'planifie'
  | 'en_cours'
  | 'en_pause'
  | 'termine'
  | 'annule';

export type StatutTache =
  | 'a_faire'
  | 'en_cours'
  | 'en_revue'
  | 'termine'
  | 'bloque';

export type PrioriteTache =
  | 'basse'
  | 'normale'
  | 'haute'
  | 'urgente';

// Helpers
export const TYPE_PROJET_LABELS: Record<TypeProjet, string> = {
  developpement: 'Développement',
  infrastructure: 'Infrastructure',
  maintenance: 'Maintenance',
  formation: 'Formation',
  audit: 'Audit',
  autre: 'Autre',
};

export const STATUT_PROJET_LABELS: Record<StatutProjet, string> = {
  brouillon: 'Brouillon',
  planifie: 'Planifié',
  en_cours: 'En cours',
  en_pause: 'En pause',
  termine: 'Terminé',
  annule: 'Annulé',
};

export const STATUT_TACHE_LABELS: Record<StatutTache, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  en_revue: 'En revue',
  termine: 'Terminé',
  bloque: 'Bloqué',
};

export const PRIORITE_TACHE_LABELS: Record<PrioriteTache, string> = {
  basse: 'Basse',
  normale: 'Normale',
  haute: 'Haute',
  urgente: 'Urgente',
};

export const STATUT_PROJET_COLORS: Record<StatutProjet, string> = {
  brouillon: '#9CA3AF',
  planifie: '#3B82F6',
  en_cours: '#10B981',
  en_pause: '#F59E0B',
  termine: '#6366F1',
  annule: '#EF4444',
};

export const STATUT_TACHE_COLORS: Record<StatutTache, string> = {
  a_faire: '#9CA3AF',
  en_cours: '#3B82F6',
  en_revue: '#F59E0B',
  termine: '#10B981',
  bloque: '#EF4444',
};

export const PRIORITE_TACHE_COLORS: Record<PrioriteTache, string> = {
  basse: '#9CA3AF',
  normale: '#3B82F6',
  haute: '#F59E0B',
  urgente: '#EF4444',
};
