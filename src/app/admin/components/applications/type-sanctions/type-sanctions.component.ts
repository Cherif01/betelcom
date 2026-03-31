import { Component, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';
import { AddTypeSanctionsComponent } from '../../../_dialogs/add-type-sanctions/add-type-sanctions.component';

export interface TSanction {
  id: number;
  libelle: string;
  nature: number; // 0 = sans période, 1 = avec période
  description?: string;
}

@Component({
  selector: 'app-type-sanctions',
  imports: [SHARED_IMPORTS],
  templateUrl: './type-sanctions.component.html',
  styleUrl: './type-sanctions.component.scss',
})
export class TypeSanctionsComponent {
  displayedColumns: string[] = [
    'no',
    'libelle',
    'description',
    'statut',
    // 'actions',
  ];
  dataSource = new MatTableDataSource<TSanction>([]);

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

  ngOnInit() {
    this.getListe();
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  // 🔹 Charger la liste
  getListe() {
    this.service.getall('settings', 'type-sanctions').subscribe((response) => {
      this.dataSource.data = response.data;
    });
  }

  // 🔹 Ajouter
  saveData() {
    this.dialog
      .open(AddTypeSanctionsComponent, {
        width: '400px',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.service
            .create('settings', 'type-sanctions', result)
            .subscribe((response) => {
              if (response.status == 1) {
                this.toastr.success(response.message, 'Succès');
                this.getListe();
              } else {
                this.toastr.error(
                  response.message || 'Une erreur est survenue',
                  'Erreur'
                );
              }
            });
        }
      });
  }

  // 🔹 Modifier
  editPoste(type: TSanction) {
    this.dialog
      .open(AddTypeSanctionsComponent, {
        width: '400px',
        data: type,
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          this.service
            .update('settings', 'type-sanctions', type.id, result)
            .subscribe((response) => {
              if (response.status == 1) {
                this.toastr.success(response.message, 'Mise à jour réussie');
                this.getListe();
              } else {
                this.toastr.error(
                  response.message || 'Erreur lors de la mise à jour',
                  'Erreur'
                );
              }
            });
        }
      });
  }

  // 🔹 Supprimer
  deleteFunction(id: number) {
    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        data: {
          title: 'Suppression demandée!',
          message: 'Voulez-vous vraiment supprimer cet élément ?',
          messageNo: 'Annuler',
          messageYes: 'Confirmer',
        },
      })
      .afterClosed()
      .subscribe((confirm: boolean) => {
        if (confirm) {
          this.service.delete('settings', 'type-sanctions', id).subscribe({
            next: (response: any) => {
              this.toastr.success(response.message, 'Succès');
              this.getListe();
            },
            error: () => {
              this.toastr.error('Erreur lors de la suppression', 'Erreur');
            },
          });
        }
      });
  }
}
