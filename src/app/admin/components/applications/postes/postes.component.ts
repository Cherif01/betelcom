import { Component, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AddDepartementComponent } from '../../../_dialogs/add-departement/add-departement.component';
import { AddPosteComponent } from '../../../_dialogs/add-poste/add-poste.component';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { DefaultDeleteComponent } from '../../../../shared/default-delete/default-delete.component';

interface Postes {
  no: number;
  ref: string;
  nom: string;
}

@Component({
  selector: 'app-postes',
  imports: [SHARED_IMPORTS],
  templateUrl: './postes.component.html',
  styleUrl: './postes.component.scss',
})
export class PostesComponent {
  displayedColumns: string[] = [
    'no',
    'nom',
    'description',
    'statut',
    'actions',
  ];
  dataSource = new MatTableDataSource<Postes>([]);

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {
    // this.service.getall('settings', 'tasks').subscribe((response) => {
    //   console.log('Response : ', response);
    //   if (response.status == 1) this.toastr.success(response.message, 'Succès');
    //   else
    //     this.toastr.error(
    //       response.message || 'Une erreur est survenue',
    //       'Erreur'
    //     );
    // });
  }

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
    this.service.getall('settings', 'fonctions').subscribe((response) => {
      this.dataSource.data = response.data;
      // console.log('Res fonction : ', response.data);
    });
  }

  addPoste() {
    // 👉 ouvrir mat-dialog pour ajout
    this.dialog
      .open(AddPosteComponent, {
        width: '600px',
        height: 'auto',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          // 👉 appel API + MAJ dataSource.data
          this.service
            .create('settings', 'fonctions', result)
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

  editPoste(poste: Postes) {
    console.log('Édition : ', poste);
    // 👉 ouvrir mat-dialog pour édition
  }

  deletePoste(poste: Postes) {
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
          this.service.delete('settings', 'fonctions', poste).subscribe({
            next: (response: any) => {
              // console.log('✅ Réponse : ', response);
              if (response.status === 1)
                this.toastr.success(response.message, 'Succès');
              this.getListe();
            },
            error: (err: any) => {
              console.error('Error : ', err);
            },
          });
        }
      });
  }
}
