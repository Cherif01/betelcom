import { Component, OnInit } from '@angular/core';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface ProcessStep {
  id: number;
  title: string;
  service: string;
  icon: string;
  color: string;
  description: string;
  duration: string;
  responsibilities: string[];
  actions: string[];
  tips: string[];
}

interface FAQ {
  question: string;
  answer: string;
  category: string;
}

@Component({
  selector: 'app-help-me',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './help-me.component.html',
  styleUrl: './help-me.component.scss',
})
export class HelpMeComponent implements OnInit {
  selectedStep: ProcessStep | null = null;
  selectedCategory = 'all';

  // Étapes du processus
  processSteps: ProcessStep[] = [
    {
      id: 1,
      title: 'Création de la Demande',
      service: 'Demandeur',
      icon: 'edit',
      color: '#3b82f6',
      description:
        "Le collaborateur crée une demande d'achat en remplissant le formulaire avec tous les détails nécessaires.",
      duration: '15-30 minutes',
      responsibilities: [
        'Remplir le formulaire de demande',
        'Joindre les devis et justificatifs',
        'Vérifier les informations saisies',
        'Soumettre la demande',
      ],
      actions: [
        'Créer une nouvelle demande',
        'Ajouter les articles nécessaires',
        'Joindre les documents requis',
        'Soumettre pour validation',
      ],
      tips: [
        "Assurez-vous d'avoir tous les devis nécessaires",
        'Vérifiez que les montants sont corrects',
        'Soyez précis dans la description',
      ],
    },
    {
      id: 2,
      title: 'Validation Service Achat',
      service: 'Service Achat',
      icon: 'shopping_cart',
      color: '#8b5cf6',
      description:
        "Le service achat vérifie la disponibilité, les prix et la conformité de la demande avec les procédures d'achat.",
      duration: '1 | 2 heures',
      responsibilities: [
        'Vérifier la disponibilité des articles',
        'Comparer les prix du marché',
        'Valider la conformité de la demande',
        'Approuver ou rejeter',
      ],
      actions: [
        'Consulter les demandes en attente',
        'Vérifier les devis fournis',
        'Comparer avec les fournisseurs référencés',
        'Approuver ou demander des modifications',
      ],
      tips: [
        'Vérifiez les contrats cadres existants',
        'Assurez-vous de la qualité des fournisseurs',
        'Négociez si nécessaire',
      ],
    },
    {
      id: 3,
      title: 'Contrôle de Gestion',
      service: 'Gestion de Contrôle',
      icon: 'fact_check',
      color: '#ec4899',
      description:
        "Le contrôle de gestion vérifie la conformité budgétaire et l'adéquation de la dépense avec la stratégie.",
      duration: '1-2 jours ouvrés',
      responsibilities: [
        'Vérifier la disponibilité budgétaire',
        "Contrôler l'imputation comptable",
        'Valider la cohérence avec le budget',
        'Approuver ou rejeter',
      ],
      actions: [
        'Consulter le budget disponible',
        "Vérifier l'imputation",
        "Analyser l'impact financier",
        "Donner l'avis de gestion",
      ],
      tips: [
        'Vérifiez le solde budgétaire',
        'Contrôlez la ligne budgétaire',
        'Anticipez les dépassements',
      ],
    },
    {
      id: 4,
      title: 'Validation DAF',
      service: 'Direction Administrative et Financière',
      icon: 'account_balance',
      color: '#f59e0b',
      description:
        "La DAF valide la conformité financière et donne son accord pour l'engagement de la dépense.",
      duration: '2-3 jours ouvrés',
      responsibilities: [
        "Valider l'engagement financier",
        'Vérifier la trésorerie disponible',
        'Approuver les dépenses importantes',
        'Autoriser le paiement',
      ],
      actions: [
        'Examiner les aspects financiers',
        'Vérifier la trésorerie',
        "Valider l'engagement",
        'Approuver ou demander des ajustements',
      ],
      tips: [
        'Consultez la situation de trésorerie',
        'Vérifiez les autorisations de dépenses',
        "Anticipez l'échéancier de paiement",
      ],
    },
    {
      id: 5,
      title: 'Validation Technique',
      service: 'Direction Technique',
      icon: 'engineering',
      color: '#06b6d4',
      description:
        'La direction technique valide la conformité technique et la pertinence des équipements ou services demandés.',
      duration: '1-2 jours ouvrés',
      responsibilities: [
        'Vérifier la conformité technique',
        'Valider les spécifications',
        'Approuver le choix des équipements',
        "Donner l'avis technique",
      ],
      actions: [
        'Examiner les spécifications techniques',
        'Vérifier la compatibilité',
        'Valider le choix technique',
        'Approuver ou proposer des alternatives',
      ],
      tips: [
        'Vérifiez les normes applicables',
        'Consultez les référentiels techniques',
        'Assurez-vous de la compatibilité',
      ],
    },
    {
      id: 6,
      title: 'Validation Direction Générale',
      service: 'DG / DGA',
      icon: 'star',
      color: '#eab308',
      description:
        "La direction générale donne l'approbation finale pour les dépenses stratégiques ou significatives.",
      duration: '2-5 jours ouvrés',
      responsibilities: [
        'Valider les dépenses stratégiques',
        'Approuver les montants importants',
        "Donner l'autorisation finale",
        "Valider l'alignement stratégique",
      ],
      actions: [
        'Examiner la demande globalement',
        "Vérifier l'alignement stratégique",
        'Valider les montants importants',
        "Donner l'approbation finale",
      ],
      tips: [
        "Vérifiez l'alignement avec la stratégie",
        "Consultez le plan d'investissement",
        "Anticipez l'impact à long terme",
      ],
    },
    {
      id: 7,
      title: 'Traitement Comptable',
      service: 'Service Comptabilité',
      icon: 'receipt_long',
      color: '#10b981',
      description:
        "La comptabilité enregistre l'engagement, prépare le paiement et assure le suivi financier.",
      duration: '2-3 jours ouvrés',
      responsibilities: [
        "Enregistrer l'engagement comptable",
        "Préparer l'ordre de paiement",
        'Effectuer le règlement',
        'Archiver les pièces justificatives',
      ],
      actions: [
        "Créer l'écriture comptable",
        'Préparer le chèque ou virement',
        'Effectuer le paiement',
        'Classer les documents',
      ],
      tips: [
        'Vérifiez tous les justificatifs',
        'Respectez les délais de paiement',
        'Archivez correctement',
      ],
    },
    {
      id: 8,
      title: 'Clôture et Archivage',
      service: 'Service RH / Archives',
      icon: 'check_circle',
      color: '#22c55e',
      description:
        'Finalisation du processus avec archivage des documents et mise à jour du dossier du collaborateur si nécessaire.',
      duration: '1 jour ouvré',
      responsibilities: [
        'Archiver les documents',
        'Mettre à jour le dossier',
        'Clôturer la demande',
        'Informer le demandeur',
      ],
      actions: [
        'Classer les documents',
        'Mettre à jour les bases de données',
        'Notifier la clôture',
        'Archiver électroniquement',
      ],
      tips: [
        'Assurez la traçabilité',
        'Respectez les durées de conservation',
        'Sécurisez les données',
      ],
    },
  ];

  // FAQ
  faqs: FAQ[] = [
    {
      question: 'Combien de temps prend une validation complète ?',
      answer:
        'Le processus complet prend généralement entre 7 et 15 jours ouvrés, selon la complexité de la demande et les montants engagés.',
      category: 'Délais',
    },
    {
      question: 'Que faire si ma demande est rejetée ?',
      answer:
        'En cas de rejet, vous recevrez une notification avec les motifs. Vous pouvez corriger les points soulevés et soumettre une nouvelle demande.',
      category: 'Processus',
    },
    {
      question: 'Quels documents dois-je fournir ?',
      answer:
        'Vous devez fournir au minimum : un devis détaillé, une justification de la demande, et selon le cas, des spécifications techniques.',
      category: 'Documents',
    },
    {
      question: "Puis-je suivre l'avancement de ma demande ?",
      answer:
        'Oui, vous pouvez suivre en temps réel l\'avancement de votre demande dans la section "Mes Demandes" avec une timeline détaillée.',
      category: 'Suivi',
    },
    {
      question: 'Quel est le montant maximum autorisé ?',
      answer:
        "Les montants varient selon votre service et votre niveau d'autorisation. Consultez votre responsable pour connaître vos limites.",
      category: 'Autorisations',
    },
    {
      question: 'Comment modifier une demande en cours ?',
      answer:
        'Tant que votre demande n\'est pas validée par le Service Achat, vous pouvez la modifier dans "Mes Demandes" en mode brouillon.',
      category: 'Modifications',
    },
    {
      question: 'Qui contacter en cas de problème ?',
      answer:
        'Contactez le Service Achat par email (achat@entreprise.com) ou par téléphone (ext. 1234) pour toute assistance.',
      category: 'Support',
    },
    {
      question: 'Les achats urgents ont-ils un circuit accéléré ?',
      answer:
        'Oui, pour les urgences justifiées, indiquez "URGENT" dans le titre et contactez directement le Service Achat.',
      category: 'Urgences',
    },
  ];

  filteredFAQs: FAQ[] = [];
  faqCategories = [
    'all',
    'Délais',
    'Processus',
    'Documents',
    'Suivi',
    'Autorisations',
    'Modifications',
    'Support',
    'Urgences',
  ];

  ngOnInit(): void {
    this.filteredFAQs = [...this.faqs];
  }

  selectStep(step: ProcessStep): void {
    this.selectedStep = step;
  }

  filterFAQs(category: string): void {
    this.selectedCategory = category;
    if (category === 'all') {
      this.filteredFAQs = [...this.faqs];
    } else {
      this.filteredFAQs = this.faqs.filter((faq) => faq.category === category);
    }
  }

  getTotalDuration(): string {
    return '7 à 15 jours ouvrés';
  }

  downloadGuide(): void {
    console.log('Téléchargement du guide PDF...');
    // TODO: Implémenter le téléchargement du guide
  }

  printPage(): void {
    window.print();
  }
}
