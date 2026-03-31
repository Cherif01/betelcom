import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormControl, FormGroup } from '@angular/forms';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface PrintSection {
  key: string;
  label: string;
  icon: string;
  checked: boolean;
  count?: number;
}

interface PrintData {
  employeeName: string;
  employeeCode: string;
  employee?: any;
  stats: any;
  sections: {
    pointages: number;
    conges: number;
    sanctions: number;
    commissions: number;
    contrats: number;
    formations: number;
    missions: number;
    paies: number;
    documents: number;
  };
}

@Component({
  selector: 'app-print-options',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './print-options.component.html',
  styleUrl: './print-options.component.scss',
})
export class PrintOptionsComponent implements OnInit {
  sections: PrintSection[] = [
    { key: 'infos_personnelles', label: 'Informations Personnelles', icon: 'person', checked: true },
    { key: 'infos_professionnelles', label: 'Informations Professionnelles', icon: 'work', checked: true },
    { key: 'statistiques', label: 'Statistiques Générales', icon: 'analytics', checked: true },
    { key: 'pointages', label: 'Historique des Pointages', icon: 'access_time', checked: true, count: 0 },
    { key: 'conges', label: 'Historique des Congés', icon: 'beach_access', checked: true, count: 0 },
    { key: 'sanctions', label: 'Historique des Sanctions', icon: 'gavel', checked: false, count: 0 },
    { key: 'commissions', label: 'Historique des Commissions', icon: 'directions_walk', checked: false, count: 0 },
    { key: 'contrats', label: 'Historique des Contrats', icon: 'description', checked: true, count: 0 },
    { key: 'formations', label: 'Historique des Formations', icon: 'school', checked: true, count: 0 },
    { key: 'missions', label: 'Historique des Missions', icon: 'flight_takeoff', checked: false, count: 0 },
    { key: 'paies', label: 'Historique des Salaires', icon: 'payments', checked: true, count: 0 },
    { key: 'documents', label: 'Liste des Documents', icon: 'folder', checked: false, count: 0 },
  ];

  // Options d'impression
  printOptions = new FormGroup({
    includePhoto: new FormControl(true),
    includeCharts: new FormControl(false),
    pageOrientation: new FormControl('portrait'),
    fontSize: new FormControl('normal'),
  });

  allSelected = false;
  today = new Date();

  constructor(
    public dialogRef: MatDialogRef<PrintOptionsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PrintData
  ) {}

  ngOnInit(): void {
    // Mettre à jour les compteurs
    this.sections.forEach((section) => {
      if (this.data.sections && this.data.sections[section.key as keyof typeof this.data.sections] !== undefined) {
        section.count = this.data.sections[section.key as keyof typeof this.data.sections];
      }
    });

    this.updateAllSelected();
  }

  toggleAll(checked: boolean): void {
    this.allSelected = checked;
    this.sections.forEach((s) => (s.checked = checked));
  }

  updateAllSelected(): void {
    this.allSelected = this.sections.every((s) => s.checked);
  }

  getSelectedSections(): string[] {
    return this.sections.filter((s) => s.checked).map((s) => s.key);
  }

  getSelectedCount(): number {
    return this.sections.filter((s) => s.checked).length;
  }

  isSectionSelected(key: string): boolean {
    const section = this.sections.find(s => s.key === key);
    return section ? section.checked : false;
  }

  getSelectedDataSections(): PrintSection[] {
    return this.sections.filter(s =>
      s.checked &&
      s.count !== undefined &&
      s.count > 0 &&
      s.key !== 'infos_personnelles' &&
      s.key !== 'infos_professionnelles' &&
      s.key !== 'statistiques'
    );
  }

  onPrint(): void {
    const selectedSections = this.getSelectedSections();
    if (selectedSections.length === 0) {
      return;
    }

    this.dialogRef.close({
      sections: selectedSections,
      options: this.printOptions.value,
    });
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
}
