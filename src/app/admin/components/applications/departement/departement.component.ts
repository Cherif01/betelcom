import { Component, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { AddDepartementComponent } from '../../../_dialogs/add-departement/add-departement.component';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { ToastrService } from 'ngx-toastr';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';

interface Departement {
  no: number;
  ref: string;
  nom: string;
  statut: 'Actif' | 'Inactif';
}

@Component({
  selector: 'app-departement',
  imports: [SHARED_IMPORTS],
  templateUrl: './departement.component.html',
  styleUrl: './departement.component.scss',
})
export class DepartementComponent {
  displayedColumns: string[] = ['no', 'ref', 'nom', 'statut', 'actions'];
  dataSource = new MatTableDataSource<Departement>([]);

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
    this.getListeDepartement();
  }

  getStatutColor(statut: string): string {
    return statut === 'Actif' ? 'primary' : 'warn';
  }

  getListeDepartement() {
    // 👉 appel API + MAJ dataSource.data
    this.service.getall('settings', 'departements').subscribe((response) => {
      this.dataSource.data = response.data;
    });
  }

  addDepartement() {
    // 👉 ouvrir mat-dialog pour ajout
    this.dialog
      .open(AddDepartementComponent, {
        width: '400px',
        height: '50vh',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          console.log('Nouveau département : ', result);
          // 👉 appel API + MAJ dataSource.data
          this.service
            .create('settings', 'departements', result)
            .subscribe((response) => {
              // console.log('Response : ', response);
              if (response.status == 1)
                this.toastr.success(response.message, 'Succès');
              else
                this.toastr.error(
                  response.message || 'Une erreur est survenue',
                  'Erreur'
                );
              this.getListeDepartement();
            });
        }
      });
  }

  editDepartement(dep: Departement) {
    console.log('Édition : ', dep);
    // 👉 ouvrir mat-dialog pour édition
  }

  deleteDepartement(dep: Departement) {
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
          this.service.delete('settings', 'departements', dep).subscribe({
            next: (response: any) => {
              // console.log('✅ Réponse : ', response);
              if (response.status === 1)
                this.toastr.success(response.message, 'Succès');
              else this.toastr.info(response.message, 'Information!');
              this.getListeDepartement();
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
