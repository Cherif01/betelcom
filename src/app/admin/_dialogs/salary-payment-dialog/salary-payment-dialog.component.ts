import { Component, Inject, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { FormatNumberDirective } from '../../directives/format-number.directive';

@Component({
  selector: 'app-salary-payment-dialog',
  standalone: true,
  imports: [SHARED_IMPORTS, FormatNumberDirective],
  templateUrl: './salary-payment-dialog.component.html',
  styleUrl: './salary-payment-dialog.component.scss',
})
export class SalaryPaymentDialogComponent implements OnInit {
  paiementForm!: FormGroup;
  loading = false;

  constructor(
    private fb: FormBuilder,
    private api: PublicServiceService,
    private toastr: ToastrService,
    private dialogRef: MatDialogRef<SalaryPaymentDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    this.paiementForm = this.fb.group({
      montant: [null, [Validators.required, Validators.min(1)]],
      method: ['Espèces', Validators.required],
      commentaire: ['']
    });
  }

  get montantNet(): number {
    return Number(this.data.montantNet || this.data.salaire_net || 0);
  }

  get montantPaye(): number {
    return Number(this.data.montantPaye || this.data.salaire_payer || 0);
  }

  get montantReste(): number {
    return Number(this.data.montantReste || this.data.salaire_restant || (this.montantNet - this.montantPaye));
  }

  fillReste(): void {
    if (this.montantReste > 0) {
      this.paiementForm.patchValue({ montant: this.montantReste });
    }
  }

  parseNumber(value: string): number {
    if (!value) return 0;
    const cleaned = value.toString().replace(/[^\d]/g, '');
    return parseInt(cleaned, 10) || 0;
  }

  submitPaiement(): void {
    if (this.paiementForm.invalid) {
      this.paiementForm.markAllAsTouched();
      return;
    }

    const montant = this.paiementForm.get('montant')?.value;
    if (montant > this.montantReste) {
      this.toastr.warning(`Le montant ne peut pas dépasser ${this.montantReste.toLocaleString()} GNF`);
      return;
    }

    this.loading = true;
    const paiementData = {
      pay_slip_id: this.data.pay_slip_id || this.data.id,
      montant: montant,
      method: this.paiementForm.get('method')?.value,
      commentaire: this.paiementForm.get('commentaire')?.value || null
    };

    this.api.create('rh', 'paid-salaries', paiementData).subscribe({
      next: () => {
        this.loading = false;
        this.toastr.success('Paiement effectué avec succès');
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.toastr.error(err.error?.message || 'Erreur lors du paiement');
      }
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }
}
