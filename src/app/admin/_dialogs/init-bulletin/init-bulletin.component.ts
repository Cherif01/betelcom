import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { trigger, transition, style, animate } from '@angular/animations';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';

@Component({
  selector: 'app-init-bulletin',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './init-bulletin.component.html',
  styleUrl: './init-bulletin.component.scss',
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(-10px)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class InitBulletinComponent implements OnInit {
  bulletinForm!: FormGroup;
  loading = false;

  // Mois disponibles (value en string)
  mois = [
    { value: 'Janvier', num: 1 },
    { value: 'Février', num: 2 },
    { value: 'Mars', num: 3 },
    { value: 'Avril', num: 4 },
    { value: 'Mai', num: 5 },
    { value: 'Juin', num: 6 },
    { value: 'Juillet', num: 7 },
    { value: 'Août', num: 8 },
    { value: 'Septembre', num: 9 },
    { value: 'Octobre', num: 10 },
    { value: 'Novembre', num: 11 },
    { value: 'Décembre', num: 12 }
  ];

  // Années disponibles
  annees: number[] = [];

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    public dialogRef: MatDialogRef<InitBulletinComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { currentMonth?: number; currentYear?: number }
  ) {}

  ngOnInit(): void {
    this.initYears();
    this.initForm();
  }

  initYears(): void {
    const currentYear = new Date().getFullYear();
    this.annees = [currentYear - 1, currentYear, currentYear + 1];
  }

  initForm(): void {
    const now = new Date();
    const currentMonthNum = this.data?.currentMonth || now.getMonth() + 1;
    const currentYear = this.data?.currentYear || now.getFullYear();
    const currentMonthStr = this.mois.find(m => m.num === currentMonthNum)?.value || 'Janvier';

    this.bulletinForm = this.fb.group({
      mois: [currentMonthStr, Validators.required],
      annee: [currentYear, Validators.required],
      libelle: [`Bulletin de paie - ${currentMonthStr} ${currentYear}`, [Validators.required, Validators.minLength(5)]],
      description: ['']
    });

    // Mettre à jour le libellé quand le mois ou l'année change
    this.bulletinForm.get('mois')?.valueChanges.subscribe(() => this.updateLibelle());
    this.bulletinForm.get('annee')?.valueChanges.subscribe(() => this.updateLibelle());
  }

  updateLibelle(): void {
    const moisValue = this.bulletinForm.get('mois')?.value;
    const anneeValue = this.bulletinForm.get('annee')?.value;
    this.bulletinForm.patchValue({
      libelle: `Bulletin de paie - ${moisValue} ${anneeValue}`
    });
  }

  getMonthLabel(): string {
    const moisValue = this.bulletinForm.get('mois')?.value;
    const anneeValue = this.bulletinForm.get('annee')?.value;
    return `${moisValue} ${anneeValue}`;
  }

  onSubmit(): void {
    if (this.bulletinForm.invalid) {
      this.toastr.error('Veuillez remplir tous les champs obligatoires');
      this.bulletinForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    // Mois en chaîne de caractère
    const moisStr = this.bulletinForm.get('mois')?.value;

    // Payload avec month (string), year, libelle, description
    const payload = {
      month: moisStr,
      year: this.bulletinForm.get('annee')?.value,
      libelle: this.bulletinForm.get('libelle')?.value,
      description: this.bulletinForm.get('description')?.value || ''
    };

    // Appel API pour créer le bulletin (le backend met les autres bulletins à status = false)
    this.api.create('rh', 'init-bulletins', payload).subscribe({
      next: (res: any) => {
        this.loading = false;
        if (res.status === 1 || res.id || res.data) {
          this.toastr.success(res.message || 'Bulletin initialisé avec succès');
          this.dialogRef.close(res.data || res);
        } else {
          this.toastr.error(res.message || 'Erreur lors de l\'initialisation');
        }
      },
      error: (err) => {
        this.loading = false;
        this.toastr.error(err.error?.message || 'Erreur lors de l\'initialisation du bulletin');
      }
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }
}
