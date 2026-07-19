import { Component, OnInit, ViewChild, AfterViewInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { ViewRequisitionComponent } from '../../_modal/view-requisition/view-requisition.component';
import { ViewDetailDemandeComponent } from '../../_modal/view-detail-demande/view-detail-demande.component';
import { TransactionSheetComponent } from '../../_modal/transaction-sheet/transaction-sheet.component';
import { FicheTransactionComponent } from '../../_modal/fiche-transaction/fiche-transaction.component';

type Periode = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';

@Component({
  selector: 'app-historique-requisition',
  standalone: true,
  imports: [SHARED_IMPORTS],
  templateUrl: './historique-requisition.component.html',
  styleUrl: './historique-requisition.component.scss',
})
export class HistoriqueRequisitionComponent implements OnInit, AfterViewInit {
  demandes: any[] = [];
  isLoading = true;
  searchText = '';
  dateDebut = '';
  dateFin = '';
  message = '';
  periode: Periode = 'today';

  readonly periodes: { key: Periode; label: string; icon: string }[] = [
    { key: 'today', label: "Aujourd'hui", icon: 'today' },
    { key: 'yesterday', label: 'Hier', icon: 'event' },
    { key: 'week', label: 'Cette semaine', icon: 'date_range' },
    { key: 'month', label: 'Ce mois', icon: 'calendar_month' },
    { key: 'year', label: 'Cette année', icon: 'calendar_today' },
  ];

  displayedColumns: string[] = ['reference', 'description', 'type', 'montant', 'date_paiement', 'actions'];
  dataSource = new MatTableDataSource<any>([]);

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(
    private service: PublicServiceService,
    private dialog: MatDialog
  ) {
    this.setPeriode('today', false);
  }

  ngOnInit(): void {
    this.loadDemandes();
  }

  setPeriode(key: Periode, reload = true): void {
    this.periode = key;
    const now = new Date();
    let debut: Date;
    let fin: Date = now;

    switch (key) {
      case 'today':
        debut = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'yesterday': {
        const y = new Date(now);
        y.setDate(now.getDate() - 1);
        debut = new Date(y.getFullYear(), y.getMonth(), y.getDate());
        fin = debut;
        break;
      }
      case 'week': {
        const day = now.getDay();
        const diff = day === 0 ? 6 : day - 1;
        debut = new Date(now);
        debut.setDate(now.getDate() - diff);
        debut = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate());
        break;
      }
      case 'month':
        debut = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        debut = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        if (reload) this.loadDemandes();
        return;
    }

    this.dateDebut = this.toInputDate(debut);
    this.dateFin = this.toInputDate(fin);
    if (reload) this.loadDemandes();
  }

  onDateInputChange(): void {
    this.periode = 'custom';
    this.loadDemandes();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  loadDemandes(): void {
    this.isLoading = true;
    this.message = '';

    this.service
      .getall('portail', 'demande-payments/historique', false, {
        date_debut: this.dateDebut,
        date_fin: this.dateFin,
      }, false)
      .subscribe({
        next: (res: any) => {
          const data = res?.data || (Array.isArray(res) ? res : []);
          this.demandes = Array.isArray(data) ? data : [];
          this.applyFilter();
          if (!this.demandes.length) {
            this.message = "Aucun paiement dans l'historique pour cette période";
          }
          this.isLoading = false;
        },
        error: (err) => {
          this.demandes = [];
          this.dataSource.data = [];
          this.message = err?.error?.message || 'Erreur de chargement';
          this.isLoading = false;
        },
      });
  }

  applyFilter(): void {
    const q = this.searchText.toLowerCase().trim();
    if (!q) {
      this.dataSource.data = this.demandes;
      return;
    }
    this.dataSource.data = this.demandes.filter(
      (row) =>
        row?.reference?.toLowerCase().includes(q) ||
        row?.description?.toLowerCase().includes(q) ||
        this.getRowType(row).toLowerCase().includes(q) ||
        row?.createdBy?.name?.toLowerCase().includes(q)
    );
  }

  private toInputDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  getMontant(row: any): number {
    return (
      Number(row?.montant) ||
      Number(row?.payment?.montant) ||
      Number(row?.total_brut) ||
      Number(row?.montant_total) ||
      0
    );
  }

  getRowType(row: any): string {
    return row?.type_demande || row?.demandes?.[0]?.demande?.type_demande || 'AUTRE';
  }

  getTypeIcon(type: string): string {
    const icons: Record<string, string> = {
      ACHAT: 'shopping_cart',
      REQUISITION: 'request_quote',
      MISSION: 'flight_takeoff',
      FOURNITURE: 'inventory_2',
      SERVICE: 'engineering',
      MAINTENANCE: 'build',
    };
    return icons[(type || '').toUpperCase()] || 'receipt_long';
  }

  getTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      ACHAT: 'Achat',
      REQUISITION: 'Réquisition',
      MISSION: 'Mission',
      FOURNITURE: 'Fourniture',
      SERVICE: 'Service',
      MAINTENANCE: 'Maintenance',
      AUTRE: 'Autre',
    };
    return labels[(type || '').toUpperCase()] || type || 'N/A';
  }

  formatMontant(m: number): string {
    return new Intl.NumberFormat('fr-FR').format(Math.round(m) || 0) + ' GNF';
  }

  formatDate(date: any): string {
    if (!date) return 'N/A';
    let d: Date;
    if (typeof date === 'string') {
      const match = date.match(/^(\d{2})-(\d{2})-(\d{4})/);
      d = match ? new Date(+match[3], +match[2] - 1, +match[1]) : new Date(date);
    } else {
      d = new Date(date);
    }
    return isNaN(d.getTime())
      ? 'N/A'
      : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  getPaymentDate(row: any): string {
    return this.formatDate(
      row?.date_paiement ||
        row?.payment?.date_paiement ||
        row?.payment?.created_at ||
        row?.updated_at ||
        row?.created_at
    );
  }

  private buildPayload(row: any): any {
    if (Array.isArray(row?.demandes) && row.demandes.length) return row;
    const p = row?.payment || {};
    return {
      ...p,
      reference: p.reference || row?.reference,
      montant: p.montant ?? this.getMontant(row),
      created_at: p.created_at || row?.created_at,
      updated_at: p.updated_at || row?.updated_at,
      createdBy: p.createdBy || row?.createdBy,
      description: p.description || row?.description,
      evolutions: p.evolutions || row?.evolutions,
      cheque: p.cheque || p.cheque_path,
      demandes: [row],
    };
  }

  viewDetails(row: any): void {
    const component: any = row?.type_demande !== 'ACHAT' ? ViewRequisitionComponent : ViewDetailDemandeComponent;
    this.dialog.open(component, { width: '900px', maxWidth: '95vw', data: row });
  }

  openTransactionSheet(row: any): void {
    this.dialog.open(TransactionSheetComponent, {
      width: '1000px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: this.buildPayload(row),
      panelClass: 'transaction-sheet-dialog',
    });
  }

  openFicheTransaction(row: any): void {
    this.dialog.open(FicheTransactionComponent, {
      width: '850px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      data: this.buildPayload(row),
      panelClass: 'fiche-transaction-dialog',
    });
  }
}
