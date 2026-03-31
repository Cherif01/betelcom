import { Component, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { StatutEmploieComponent } from '../../../_dialogs/statut-emploie/statut-emploie.component';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';

interface Status {
  no: number;
  libelle: string;
  description: string;
}

@Component({
  selector: 'app-emploie-status',
  imports: [SHARED_IMPORTS],
  templateUrl: './emploie-status.component.html',
  styleUrl: './emploie-status.component.scss',
})
export class EmploieStatusComponent {
  displayedColumns: string[] = [
    'no',
    'libelle',
    'description',
    'statut',
    'actions',
  ];
  dataSource = new MatTableDataSource<Status>([]);

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  ngOnInit() {
    this.getListe();
  }

  getStatutColor(statut: string): string {
    return statut === 'Actif' ? 'primary' : 'warn';
  }

  getListe() {
    // 👉 appel API + MAJ dataSource.data
    this.service.getall('settings', 'status-emplois').subscribe((response) => {
      if (response.status == 1) {
        // console.log('Res : ', response.data);
        this.dataSource.data = response.data;
      }
    });
  }

  addPoste() {
    // 👉 ouvrir mat-dialog pour ajout
    this.dialog
      .open(StatutEmploieComponent, {
        width: '400px',
        height: '50vh',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          // 👉 appel API + MAJ dataSource.data
          this.service
            .create('settings', 'status-emplois', result)
            .subscribe((response) => {
              // console.log('Response : ', response);
              if (response.status == 1)
                this.toastr.success(response.message, 'Succès');
              else
                this.toastr.error(
                  response.message || 'Une erreur est survenue',
                  'Erreur'
                );
              this.getListe();
            });
        }
      });
  }

  editStatus(poste: Status) {
    console.log('Édition : ', poste);
    // 👉 ouvrir mat-dialog pour édition
  }

  deleteStatus(status: Status) {
    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        data: {
          title: 'Suppression demandée!',
          message: 'Voulez-vous vraiment supprimer cet élément ?',
          messageNo: 'Non ?',
          messageYes: 'Confirmer !',
        },
      })
      .afterClosed()
      .subscribe((data: any) => {
        if (data) {
          this.service.delete('settings', 'status-emplois', status).subscribe({
            next: (response: any) => {
              // console.log('✅ Réponse : ', response);
              if (response.status === 1)
                this.toastr.success(response.message, 'Succès');
              else this.toastr.info(response.message, 'Information!');
              this.getListe();
            },
            error: (err: any) => {
              console.error('Error : ', err);
              this.toastr.error(err.error.message);
            },
          });
        }
      });
  }
}
