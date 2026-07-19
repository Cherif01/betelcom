// detail-evolution-process.component.ts
import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { CommonModule } from '@angular/common';
import { trigger, transition, style, animate } from '@angular/animations';

/**
 * Workflow des documents:
 *
 * DEMANDE D'ACHAT:
 * Responsable Achat -> D.Technique -> DAF -> Ges. Controle -> DGA -> DG
 *
 * REQUISITION:
 * D.Technique -> DAF -> Ges. Controle -> DGA -> DG
 *
 * PAIEMENT:
 * DAF (initiation, status=0, is_paid=1) -> Ges. C -> D.Technique -> DGA -> DG (status=3, is_paid=2)
 */

interface ProcessStep {
  id: number;
  label: string;
  service: string;
  icon: string;
  status: 'completed' | 'current' | 'pending' | 'rejected';
  date?: string;
  user?: string;
  comment?: string;
  color: string;
  ordre: number;
}

interface WorkflowType {
  name: string;
  icon: string;
  color: string;
  description: string;
}

@Component({
  selector: 'app-detail-evolution-process',
  standalone: true,
  imports: [SHARED_IMPORTS, CommonModule],
  templateUrl: './detail-evolution-process.component.html',
  styleUrl: './detail-evolution-process.component.scss',
  animations: [
    trigger('slideIn', [
      transition(':enter', [
        style({ transform: 'translateX(100%)', opacity: 0 }),
        animate('300ms ease-out', style({ transform: 'translateX(0)', opacity: 1 })),
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ transform: 'translateX(100%)', opacity: 0 })),
      ]),
    ]),
    trigger('fadeInUp', [
      transition(':enter', [
        style({ transform: 'translateY(20px)', opacity: 0 }),
        animate('400ms ease-out', style({ transform: 'translateY(0)', opacity: 1 })),
      ]),
    ]),
  ],
})
export class DetailEvolutionProcessComponent implements OnInit {
  steps: ProcessStep[] = [];
  currentStepIndex: number = 0;
  documentPosition: number = 0;
  selectedStep: ProcessStep | null = null;

  // Type de document pour adapter le workflow
  documentType: string = 'ACHAT';

  // Informations sur le workflow actuel
  workflowInfo: WorkflowType = {
    name: 'Demande d\'achat',
    icon: 'shopping_cart',
    color: '#2196f3',
    description: 'Processus de demande d\'achat',
  };

  // Mapping des services aux étapes pour ACHAT
  // ACHAT: Responsable Achat -> D. TECHNIQUE -> DAF -> Ges. C -> DGA -> DG
  private serviceStepMappingAchat: { [key: string]: number } = {
    'SERVICE ACHAT': 1,
    'ACHAT': 1,
    'RESPONSABLE ACHAT': 1,
    'DIRECTEUR TECHNIQUE': 2,
    'DIRECTION TECHNIQUE': 2,
    'D. TECHNIQUE': 2,
    'D.TECHNIQUE': 2,
    'DAF': 3,
    'DIRECTION ADMINISTRATIVE ET FINANCIERE': 3,
    'GESTION DE CONTROLE': 4,
    'GESTION CONTROLE': 4,
    'GES. CONTROLE': 4,
    'GES. C': 4,
    'G.CONTROLE': 4,
    'G. CONTROLE': 4,
    'CONTROLE': 4,
    'DGA': 5,
    'DIRECTEUR GENERAL ADJOINT': 5,
    'DG': 6,
    'DIRECTEUR GENERAL': 6,
    'DIRECTION GENERALE': 6,
  };

  // Mapping des services aux étapes pour REQUISITION
  // REQUISITION: D. TECHNIQUE -> DAF -> Ges. C -> DGA -> DG
  private serviceStepMappingRequisition: { [key: string]: number } = {
    'DIRECTEUR TECHNIQUE': 1,
    'DIRECTION TECHNIQUE': 1,
    'D. TECHNIQUE': 1,
    'D.TECHNIQUE': 1,
    'DAF': 2,
    'DIRECTION ADMINISTRATIVE ET FINANCIERE': 2,
    'GESTION DE CONTROLE': 3,
    'GESTION CONTROLE': 3,
    'GES. CONTROLE': 3,
    'GES. C': 3,
    'G.CONTROLE': 3,
    'G. CONTROLE': 3,
    'CONTROLE': 3,
    'DGA': 4,
    'DIRECTEUR GENERAL ADJOINT': 4,
    'DG': 5,
    'DIRECTEUR GENERAL': 5,
    'DIRECTION GENERALE': 5,
  };

  // Mapping des services aux étapes pour le PAIEMENT
  // PAIEMENT: DAF -> Ges. C -> D. TECHNIQUE -> DGA -> DG
  private serviceStepMappingPaiement: { [key: string]: number } = {
    'DAF': 1,
    'DIRECTION ADMINISTRATIVE ET FINANCIERE': 1,
    'GESTION DE CONTROLE': 2,
    'GESTION CONTROLE': 2,
    'GES. CONTROLE': 2,
    'GES. C': 2,
    'G.CONTROLE': 2,
    'G. CONTROLE': 2,
    'CONTROLE': 2,
    'DIRECTEUR TECHNIQUE': 3,
    'DIRECTION TECHNIQUE': 3,
    'D. TECHNIQUE': 3,
    'D.TECHNIQUE': 3,
    'DGA': 4,
    'DIRECTEUR GENERAL ADJOINT': 4,
    'DG': 5,
    'DIRECTEUR GENERAL': 5,
    'DIRECTION GENERALE': 5,
  };

  // Getter pour le mapping actif selon le type de document
  private get serviceStepMapping(): { [key: string]: number } {
    if (this.data?.isPaiement) {
      return this.serviceStepMappingPaiement;
    }
    return this.documentType === 'REQUISITION'
      ? this.serviceStepMappingRequisition
      : this.serviceStepMappingAchat;
  }

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    private dialogRef: MatDialogRef<DetailEvolutionProcessComponent>
  ) {}

  ngOnInit() {
    this.initializeWorkflowInfo();
    this.initializeSteps();
    this.calculateCurrentStep();
    // Attendre que le DOM soit prêt avant d'animer
    setTimeout(() => {
      this.animateDocument();
    }, 100);
  }

  /**
   * Initialise les informations sur le workflow
   */
  private initializeWorkflowInfo(): void {
    this.documentType = this.getDocumentType();

    if (this.data?.isPaiement) {
      this.workflowInfo = {
        name: 'Paiement',
        icon: 'payments',
        color: '#4caf50',
        description: 'Processus de paiement des demandes approuvées',
      };
    } else if (this.documentType === 'REQUISITION') {
      this.workflowInfo = {
        name: 'Réquisition',
        icon: 'receipt_long',
        color: '#9c27b0',
        description: 'Processus de réquisition interne',
      };
    } else {
      this.workflowInfo = {
        name: 'Demande d\'achat',
        icon: 'shopping_cart',
        color: '#2196f3',
        description: 'Processus de demande d\'achat',
      };
    }
  }

  /**
   * Récupère le type de document
   */
  private getDocumentType(): string {
    return (
      this.data?.type_demande?.libelle ||
      this.data?.type_demande ||
      this.data?.type_doc ||
      'ACHAT'
    )
      .toString()
      .toUpperCase();
  }

  initializeSteps() {
    let allSteps: ProcessStep[];

    // Si c'est un processus de paiement
    if (this.data?.isPaiement) {
      allSteps = this.getPaiementSteps();
    }
    // Si c'est une REQUISITION
    else if (this.documentType === 'REQUISITION') {
      allSteps = this.getRequisitionSteps();
    }
    // Sinon c'est un ACHAT
    else {
      allSteps = this.getAchatSteps();
    }

    // Récupérer les évolutions de l'API
    const evolutions = this.data?.evolutions || [];

    // Mapper les évolutions aux étapes
    this.steps = allSteps.map((step) => {
      // Chercher l'évolution correspondante
      const evolution = evolutions.find((e: any) => {
        const serviceName = e.service?.libelle?.toUpperCase() || '';
        const stepId = this.serviceStepMapping[serviceName];
        return stepId === step.id;
      });

      if (evolution) {
        const status =
          evolution.status === 'accepter'
            ? 'completed'
            : evolution.status === 'rejeter'
            ? 'rejected'
            : 'current';

        return {
          ...step,
          status,
          date: this.parseDate(evolution.action_date),
          user: evolution.user?.name,
          comment: evolution.motif,
        };
      }

      return step;
    });
  }

  /**
   * Étapes pour le processus ACHAT
   * Responsable Achat -> D. TECHNIQUE -> DAF -> Ges. C -> DGA -> DG
   */
  private getAchatSteps(): ProcessStep[] {
    const steps: ProcessStep[] = [
      {
        id: 1,
        label: 'Responsable Achat',
        service: 'SERVICE ACHAT',
        icon: 'shopping_cart',
        color: '#2196f3',
        status: 'pending',
        ordre: 1,
      },
      {
        id: 2,
        label: 'Direction Technique',
        service: 'D.TECHNIQUE',
        icon: 'engineering',
        color: '#00bcd4',
        status: 'pending',
        ordre: 2,
      },
      {
        id: 3,
        label: 'DAF',
        service: 'Direction Administrative et Financière',
        icon: 'account_balance',
        color: '#ff9800',
        status: 'pending',
        ordre: 3,
      },
      {
        id: 4,
        label: 'Gestion de Contrôle',
        service: 'GES. CONTROLE',
        icon: 'fact_check',
        color: '#9c27b0',
        status: 'pending',
        ordre: 4,
      },
      {
        id: 5,
        label: 'DGA',
        service: 'Directeur Général Adjoint',
        icon: 'admin_panel_settings',
        color: '#607d8b',
        status: 'pending',
        ordre: 5,
      },
      {
        id: 6,
        label: 'DG',
        service: 'Directeur Général',
        icon: 'verified_user',
        color: '#ffc107',
        status: 'pending',
        ordre: 6,
      },
    ];

    // Ajouter l'étape de paiement si DG a validé
    if (this.isDGApproved()) {
      steps.push(this.getPaymentStep());
    }

    return steps;
  }

  /**
   * Étapes pour le processus REQUISITION
   * D. TECHNIQUE -> DAF -> Ges. C -> DGA -> DG
   */
  private getRequisitionSteps(): ProcessStep[] {
    const steps: ProcessStep[] = [
      {
        id: 1,
        label: 'Direction Technique',
        service: 'D.TECHNIQUE',
        icon: 'engineering',
        color: '#00bcd4',
        status: 'pending',
        ordre: 1,
      },
      {
        id: 2,
        label: 'DAF',
        service: 'Direction Administrative et Financière',
        icon: 'account_balance',
        color: '#ff9800',
        status: 'pending',
        ordre: 2,
      },
      {
        id: 3,
        label: 'Gestion de Contrôle',
        service: 'GES. CONTROLE',
        icon: 'fact_check',
        color: '#9c27b0',
        status: 'pending',
        ordre: 3,
      },
      {
        id: 4,
        label: 'DGA',
        service: 'Directeur Général Adjoint',
        icon: 'admin_panel_settings',
        color: '#607d8b',
        status: 'pending',
        ordre: 4,
      },
      {
        id: 5,
        label: 'DG',
        service: 'Directeur Général',
        icon: 'verified_user',
        color: '#ffc107',
        status: 'pending',
        ordre: 5,
      },
    ];

    // Ajouter l'étape de paiement si DG a validé
    if (this.isDGApproved()) {
      steps.push(this.getPaymentStep());
    }

    return steps;
  }

  /**
   * Étapes pour le processus de PAIEMENT
   * Statut 0→1: Gestion de Contrôle
   * Statut 1→2: Directeur Technique
   * Statut 2→3: DGA
   * Statut 3→4: DG (paiement finalisé)
   * Statut 4: Chèque payé
   */
  private getPaiementSteps(): ProcessStep[] {
    const isPaid = this.data?.is_paid;
    const paiementStatus = this.data?.paiement_status || 0;

    const steps: ProcessStep[] = [
      {
        id: 1,
        label: 'DAF - Initiation',
        service: 'Direction Administrative et Financière',
        icon: 'payments',
        color: '#ff9800',
        status: isPaid >= 1 ? 'completed' : 'current',
        ordre: 1,
      },
      {
        id: 2,
        label: 'Gestion de Contrôle',
        service: 'GES. CONTROLE',
        icon: 'fact_check',
        color: '#9c27b0',
        status: paiementStatus >= 1 ? 'completed' : (isPaid >= 1 ? 'current' : 'pending'),
        ordre: 2,
      },
      {
        id: 3,
        label: 'Direction Technique',
        service: 'D.TECHNIQUE',
        icon: 'engineering',
        color: '#00bcd4',
        status: paiementStatus >= 2 ? 'completed' : (paiementStatus >= 1 ? 'current' : 'pending'),
        ordre: 3,
      },
      {
        id: 4,
        label: 'DGA',
        service: 'Directeur Général Adjoint',
        icon: 'admin_panel_settings',
        color: '#607d8b',
        status: paiementStatus >= 3 ? 'completed' : (paiementStatus >= 2 ? 'current' : 'pending'),
        ordre: 4,
      },
      {
        id: 5,
        label: 'DG - Validation Finale',
        service: 'Directeur Général',
        icon: 'verified',
        color: '#ffc107',
        status: paiementStatus >= 4 ? 'completed' : (paiementStatus >= 3 ? 'current' : 'pending'),
        ordre: 5,
      },
    ];

    // Ajouter l'étape finale si le paiement est terminé
    if (isPaid === 2 || paiementStatus >= 4) {
      steps.push({
        id: 6,
        label: 'Chèque Payé',
        service: 'Paiement finalisé',
        icon: 'check_circle',
        color: '#4caf50',
        status: 'completed',
        ordre: 6,
      });
    }

    return steps;
  }

  /**
   * Retourne l'étape de paiement selon is_paid et paiement_status
   * is_paid = 0: Non initié
   * is_paid = 1: En cours (DAF a initié le paiement)
   * is_paid = 2: Payé (status paiement = 4, DG a validé)
   */
  private getPaymentStep(): ProcessStep {
    const isPaid = this.data?.is_paid;
    const paiementStatus = this.data?.paiement_status || 0;
    // Pour ACHAT: id=7, pour REQUISITION: id=6
    const stepId = this.documentType === 'REQUISITION' ? 6 : 7;

    if (isPaid === 2 || paiementStatus >= 4) {
      return {
        id: stepId,
        label: 'Paiement Effectué',
        service: 'Transaction terminée',
        icon: 'check_circle',
        color: '#4caf50',
        status: 'completed',
        ordre: stepId,
      };
    } else if (isPaid === 1 || paiementStatus > 0) {
      return {
        id: stepId,
        label: 'Paiement en cours',
        service: `Étape ${paiementStatus}/4`,
        icon: 'hourglass_top',
        color: '#ff9800',
        status: 'current',
        ordre: stepId,
      };
    } else {
      return {
        id: stepId,
        label: 'En attente de paiement',
        service: 'DAF - Initiation requise',
        icon: 'schedule',
        color: '#9e9e9e',
        status: 'pending',
        ordre: stepId,
      };
    }
  }

  /**
   * Vérifier si DGA a approuvé le document
   */
  isDGAApproved(): boolean {
    const evolutions = this.data?.evolutions || [];
    return evolutions.some((e: any) => {
      const serviceName = e.service?.libelle?.toUpperCase() || '';
      return (
        (serviceName === 'DGA' ||
         serviceName === 'DIRECTEUR GENERAL ADJOINT') &&
        e.status === 'accepter'
      );
    });
  }

  /**
   * Vérifier si DG a approuvé le document (validation finale)
   */
  isDGApproved(): boolean {
    const evolutions = this.data?.evolutions || [];
    return evolutions.some((e: any) => {
      const serviceName = e.service?.libelle?.toUpperCase() || '';
      return (
        (serviceName === 'DG' ||
         serviceName === 'DIRECTEUR GENERAL' ||
         serviceName === 'DIRECTION GENERALE') &&
        e.status === 'accepter'
      );
    });
  }

  /**
   * Obtenir le statut du paiement formaté
   */
  getPaymentStatus(): { label: string; icon: string; color: string; bgColor: string } {
    const isPaid = this.data?.is_paid;
    const paiementStatus = this.data?.paiement_status || 0;

    if (isPaid === 2 || paiementStatus >= 4) {
      return {
        label: 'Payé',
        icon: 'check_circle',
        color: '#4caf50',
        bgColor: 'rgba(76, 175, 80, 0.1)',
      };
    } else if (paiementStatus === 3) {
      return {
        label: 'En attente DG',
        icon: 'hourglass_top',
        color: '#ffc107',
        bgColor: 'rgba(255, 193, 7, 0.1)',
      };
    } else if (paiementStatus === 2) {
      return {
        label: 'En attente DGA',
        icon: 'hourglass_top',
        color: '#607d8b',
        bgColor: 'rgba(96, 125, 139, 0.1)',
      };
    } else if (paiementStatus === 1) {
      return {
        label: 'En attente D.Technique',
        icon: 'hourglass_top',
        color: '#00bcd4',
        bgColor: 'rgba(0, 188, 212, 0.1)',
      };
    } else if (isPaid === 1) {
      return {
        label: 'Paiement en cours',
        icon: 'hourglass_top',
        color: '#ff9800',
        bgColor: 'rgba(255, 152, 0, 0.1)',
      };
    } else if (this.isDGApproved()) {
      return {
        label: 'En attente du chèque',
        icon: 'payments',
        color: '#ff5722',
        bgColor: 'rgba(255, 87, 34, 0.1)',
      };
    }
    return {
      label: 'Non applicable',
      icon: 'block',
      color: '#9e9e9e',
      bgColor: 'rgba(158, 158, 158, 0.1)',
    };
  }

  /**
   * Vérifier si le document est complètement terminé
   */
  isCompleted(): boolean {
    return this.isDGApproved() && this.data?.is_paid === 2;
  }

  /**
   * Vérifier si le document est en attente de paiement
   */
  isWaitingPayment(): boolean {
    return this.isDGApproved() && (this.data?.is_paid === 0 || this.data?.is_paid === 1);
  }

  /**
   * Vérifie si une étape a été rejetée
   */
  hasRejection(): boolean {
    return this.steps.some(s => s.status === 'rejected');
  }

  /**
   * Obtient l'étape rejetée
   */
  getRejectedStep(): ProcessStep | undefined {
    return this.steps.find(s => s.status === 'rejected');
  }

  parseDate(dateString: string): string {
    if (!dateString) return '';

    try {
      // Format: "26-11-2025 18:47:41" ou ISO
      if (dateString.includes('T')) {
        return dateString;
      }

      const parts = dateString.split(' ');
      if (parts.length < 2) return '';

      const dateParts = parts[0].split('-');
      const timeParts = parts[1].split(':');

      // Créer un objet Date
      const date = new Date(
        parseInt(dateParts[2]), // année
        parseInt(dateParts[1]) - 1, // mois (0-indexé)
        parseInt(dateParts[0]), // jour
        parseInt(timeParts[0]), // heure
        parseInt(timeParts[1]), // minute
        parseInt(timeParts[2] || '0') // seconde
      );

      return date.toISOString();
    } catch {
      return '';
    }
  }

  calculateCurrentStep() {
    // Trouver l'index de la première étape "current" ou "pending"
    this.currentStepIndex = this.steps.findIndex(
      (s) => s.status === 'current' || s.status === 'pending'
    );

    // Si toutes les étapes sont complétées
    if (this.currentStepIndex === -1) {
      this.currentStepIndex = this.steps.length - 1;
      return;
    }

    // Si la première étape non traitée n'est pas marquée comme "current", la marquer
    if (this.steps[this.currentStepIndex].status === 'pending') {
      // Vérifier si l'étape précédente est complétée ou rejetée
      if (
        this.currentStepIndex === 0 ||
        this.steps[this.currentStepIndex - 1].status === 'completed' ||
        this.steps[this.currentStepIndex - 1].status === 'rejected'
      ) {
        this.steps[this.currentStepIndex].status = 'current';
      }
    }
  }

  animateDocument() {
    // Calculer la position du document en fonction de l'étape actuelle
    const totalSteps = this.steps.length;
    if (totalSteps <= 1) {
      this.documentPosition = 0;
      return;
    }

    // Compter les étapes complétées pour un positionnement précis
    const completedSteps = this.steps.filter(
      (s) => s.status === 'completed'
    ).length;

    // Si une étape est en cours, positionner le document entre completed et current
    const currentIndex = this.steps.findIndex((s) => s.status === 'current');
    const rejectedIndex = this.steps.findIndex((s) => s.status === 'rejected');

    let targetPosition: number;

    if (rejectedIndex !== -1) {
      // Si rejeté, positionner au niveau de l'étape rejetée
      targetPosition = rejectedIndex / (totalSteps - 1);
    } else if (currentIndex !== -1) {
      // Document au niveau de l'étape en cours
      targetPosition = currentIndex / (totalSteps - 1);
    } else if (completedSteps === totalSteps) {
      // Toutes les étapes complétées
      targetPosition = 1;
    } else {
      // Document au niveau de la dernière étape complétée
      targetPosition = Math.max(0, completedSteps - 1) / (totalSteps - 1);
    }

    // Animation fluide avec délai
    setTimeout(() => {
      this.documentPosition = targetPosition * 100;
    }, 300);
  }

  getStepStatus(index: number): string {
    return this.steps[index]?.status || 'pending';
  }

  isStepActive(index: number): boolean {
    return this.currentStepIndex === index;
  }

  getProgressPercentage(): number {
    const completedSteps = this.steps.filter(
      (s) => s.status === 'completed'
    ).length;
    return (completedSteps / this.steps.length) * 100;
  }

  getStepBackground(step: ProcessStep): string {
    if (step.status === 'completed') {
      return 'linear-gradient(135deg, #4caf50 0%, #66bb6a 100%)';
    }
    if (step.status === 'rejected') {
      return 'linear-gradient(135deg, #f44336 0%, #ef5350 100%)';
    }
    if (step.status === 'current') {
      return 'linear-gradient(135deg, #ff9800 0%, #ffa726 100%)';
    }
    return 'linear-gradient(135deg, #9e9e9e 0%, #bdbdbd 100%)';
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'completed':
        return 'Validé';
      case 'rejected':
        return 'Rejeté';
      case 'current':
        return 'En cours';
      default:
        return 'En attente';
    }
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'completed':
        return 'check_circle';
      case 'rejected':
        return 'cancel';
      case 'current':
        return 'schedule';
      default:
        return 'radio_button_unchecked';
    }
  }

  selectStep(step: ProcessStep) {
    this.selectedStep = step;
  }

  close() {
    this.dialogRef.close();
  }

  /**
   * Formate le montant
   */
  formatAmount(amount: number): string {
    if (!amount) return '—';
    return new Intl.NumberFormat('fr-GN', {
      style: 'currency',
      currency: 'GNF',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  downloadReport() {
    // TODO: Implémenter la génération du PDF
    console.log('Téléchargement du rapport...');
  }
}
