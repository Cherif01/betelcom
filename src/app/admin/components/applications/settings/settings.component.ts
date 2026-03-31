import { Component, ViewChild } from '@angular/core';
import { SHARED_IMPORTS } from '../../../../shared/shared-imports';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastrService } from 'ngx-toastr';
import { PublicServiceService } from '../../../../shared/services/public/public-service.service';
import { AddPrimeComponent } from '../../../_dialogs/add-prime/add-prime.component';

interface Primes {
  no: number;
  ref: string;
  nom: string;
  statut: 'Actif' | 'Inactif';
}

@Component({
  selector: 'app-settings',
  imports: [SHARED_IMPORTS],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  displayedColumns: string[] = [
    'no',
    'libelle',
    'description',
    'etat',
    'actions',
  ];
  dataSource = new MatTableDataSource<Primes>([]);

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

  getListeDepartement() {
    // 👉 appel API + MAJ dataSource.data
    this.service.getall('settings', 'primes').subscribe((response) => {
      this.dataSource.data = response.data;
    });
  }

  addPrime() {
    // 👉 ouvrir mat-dialog pour ajout
    this.dialog
      .open(AddPrimeComponent, {
        width: '400px',
        height: '50vh',
      })
      .afterClosed()
      .subscribe((result) => {
        if (result) {
          console.log('Nouveau prime : ', result);
          // 👉 appel API + MAJ dataSource.data
          this.service
            .create('settings', 'primes', result)
            .subscribe((response) => {
              console.log('Response : ', response);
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

  editDepartement(dep: Primes) {
    console.log('Édition : ', dep);
    // 👉 ouvrir mat-dialog pour édition
  }

  deleteDepartement(dep: Primes) {
    console.log('Suppression : ', dep);
    // 👉 confirmation + suppression
  }
}
