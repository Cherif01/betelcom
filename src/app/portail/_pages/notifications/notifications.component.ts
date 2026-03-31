// notifications.component.ts
import { Component, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ToastrService } from 'ngx-toastr';
import { DefaultDeleteComponent } from '../../../shared/default-delete/default-delete.component';
import { PublicServiceService } from '../../../shared/services/public/public-service.service';
import { SHARED_IMPORTS } from '../../../shared/shared-imports';

interface Notification {
  id: number;
  titre: string;
  message: string;
  type: 'info' | 'conge' | 'pointage' | 'document' | 'alerte';
  isRead: boolean;
  date: Date;
  icon: string;
}

@Component({
  selector: 'app-notifications',
  imports: [SHARED_IMPORTS],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.scss',
})
export class NotificationsComponent {
  notifications: Notification[] = [];
  filteredNotifications: Notification[] = [];
  filterType: 'all' | 'unread' | 'read' = 'all';

  constructor(
    private dialog: MatDialog,
    private service: PublicServiceService,
    private toastr: ToastrService
  ) {}

  ngOnInit() {
    this.getNotifications();
  }

  getNotifications() {
    this.service.getall('notifications', 'list').subscribe((response) => {
      this.notifications = response.data;
      this.applyFilter();
      console.log(response.data);
    });

    // Données de test
    this.notifications = [
      {
        id: 1,
        titre: 'Nouvelle demande de congé',
        message:
          'Mamadou Diallo a soumis une demande de congé du 15 au 20 déc.',
        type: 'conge',
        isRead: false,
        date: new Date('2025-11-25T09:30:00'),
        icon: 'event_available',
      },
      {
        id: 2,
        titre: 'Retard détecté',
        message: 'Aissatou Barry a pointé à 09h15. Retard de 45 minutes.',
        type: 'pointage',
        isRead: false,
        date: new Date('2025-11-25T09:15:00'),
        icon: 'schedule',
      },
      {
        id: 3,
        titre: 'Document à signer',
        message:
          'Le contrat de Ibrahima Sow attend votre signature électronique.',
        type: 'document',
        isRead: true,
        date: new Date('2025-11-24T16:20:00'),
        icon: 'description',
      },
      {
        id: 4,
        titre: 'Rapport mensuel disponible',
        message:
          'Le rapport de présence du mois de novembre est prêt à consulter.',
        type: 'info',
        isRead: true,
        date: new Date('2025-11-24T08:00:00'),
        icon: 'analytics',
      },
      {
        id: 5,
        titre: "Fin de période d'essai",
        message:
          "La période d'essai de Fatoumata Camara prend fin dans 5 jours.",
        type: 'alerte',
        isRead: false,
        date: new Date('2025-11-23T10:00:00'),
        icon: 'warning',
      },
    ];
    this.applyFilter();
  }

  applyFilter() {
    if (this.filterType === 'all') {
      this.filteredNotifications = this.notifications;
    } else if (this.filterType === 'unread') {
      this.filteredNotifications = this.notifications.filter((n) => !n.isRead);
    } else {
      this.filteredNotifications = this.notifications.filter((n) => n.isRead);
    }
  }

  setFilter(type: 'all' | 'unread' | 'read') {
    this.filterType = type;
    this.applyFilter();
  }

  markAsRead(notif: Notification) {
    if (!notif.isRead) {
      this.service
        .update('notifications', 'mark-read', notif.id, {})
        .subscribe({
          next: () => {
            notif.isRead = true;
            this.toastr.success('Notification marquée comme lue');
          },
          error: () => this.toastr.error('Erreur lors de la mise à jour'),
        });
    }
  }

  markAllAsRead() {
    this.service.update('notifications', 'mark-all-read', 0, {}).subscribe({
      next: () => {
        this.notifications.forEach((n) => (n.isRead = true));
        this.toastr.success(
          'Toutes les notifications sont marquées comme lues'
        );
        this.applyFilter();
      },
      error: () => this.toastr.error('Erreur lors de la mise à jour'),
    });
  }

  deleteNotification(id: number) {
    this.dialog
      .open(DefaultDeleteComponent, {
        disableClose: true,
        data: {
          title: 'Supprimer la notification',
          message: 'Voulez-vous vraiment supprimer cette notification ?',
          messageNo: 'Annuler',
          messageYes: 'Supprimer',
        },
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (confirmed) {
          this.service.delete('notifications', 'delete', id).subscribe({
            next: () => {
              this.notifications = this.notifications.filter(
                (n) => n.id !== id
              );
              this.applyFilter();
              this.toastr.success('Notification supprimée');
            },
            error: () => this.toastr.error('Erreur lors de la suppression'),
          });
        }
      });
  }

  getUnreadCount(): number {
    return this.notifications.filter((n) => !n.isRead).length;
  }
}
