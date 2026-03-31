import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

@Component({
  selector: 'app-add-presence-manuel',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './add-presence-manuel.component.html',
  styleUrls: ['./add-presence-manuel.component.scss'],
})
export class AddPresenceManuelComponent implements OnInit {
  presenceForm!: FormGroup;
  employees: any[] = [];
  loading = false;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.presenceForm = this.fb.group({
      employee_id: [null, Validators.required],
      date_pointage: [null, Validators.required],
      heure_entree: [null, Validators.pattern(/^([0-1]\d|2[0-3]):[0-5]\d$/)], // HH:mm
      debut_pause: [null, Validators.pattern(/^([0-1]\d|2[0-3]):[0-5]\d$/)],
      fin_pause: [null, Validators.pattern(/^([0-1]\d|2[0-3]):[0-5]\d$/)],
      heure_sortie: [null, Validators.pattern(/^([0-1]\d|2[0-3]):[0-5]\d$/)],
      motif: [null],
    });

    this.loadEmployees();
  }

  // Charger la liste des employés
  loadEmployees(): void {
    this.api.getall('rh', 'employees').subscribe({
      next: (res) => {
        this.employees = Array.isArray(res) ? res : res?.data ?? [];
      },
      error: () => this.toastr.error('❌ Erreur chargement employés', 'Erreur'),
    });
  }

  // Normaliser une heure en HH:mm:ss
  private normalizeTime(time: string | null): string | null {
    if (!time) return null;
    return time.length === 5 ? `${time}:00` : time; // si "09:00" → "09:00:00"
  }

  // Soumettre la présence
  submitPresence(): void {
    if (this.presenceForm.invalid) {
      this.toastr.error(
        'Veuillez corriger les erreurs du formulaire',
        '❌ Validation'
      );
      return;
    }

    this.loading = true;

    const raw = this.presenceForm.value;

    // ✅ Reformater la date en Y-m-d
    const d = new Date(raw.date_pointage);
    const formattedDate = d.toISOString().split('T')[0]; // "2025-09-24"

    const payload = {
      ...raw,
      date_pointage: formattedDate,
      heure_entree: this.normalizeTime(raw.heure_entree),
      debut_pause: this.normalizeTime(raw.debut_pause),
      fin_pause: this.normalizeTime(raw.fin_pause),
      heure_sortie: this.normalizeTime(raw.heure_sortie),
    };

    console.log('Payload envoyé au backend : ', payload);

    this.api.create('rh', 'pointages', payload).subscribe({
      next: (res) => {
        if (res.status == 1) {
          this.toastr.success(res.message, '✅ Succès');
          this.presenceForm.reset();
        } else {
          this.toastr.error(res.message, '❌ Erreur');
        }
      },
      error: () =>
        this.toastr.error("❌ Erreur lors de l'enregistrement", 'Erreur'),
      complete: () => (this.loading = false),
    });
  }
}
