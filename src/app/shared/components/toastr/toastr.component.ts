import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { ToastrService, Toast } from '../../services/toastr.service';
import { trigger, transition, style, animate, state } from '@angular/animations';

@Component({
  selector: 'app-toastr',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './toastr.component.html',
  styleUrls: ['./toastr.component.scss'],
  animations: [
    trigger('toastAnimation', [
      transition(':enter', [
        style({ transform: 'translateX(400px)', opacity: 0 }),
        animate('300ms ease-out', style({ transform: 'translateX(0)', opacity: 1 }))
      ]),
      transition(':leave', [
        animate('200ms ease-in', style({ transform: 'translateX(400px)', opacity: 0 }))
      ])
    ])
  ]
})
export class ToastrComponent implements OnInit {
  toasts: Toast[] = [];

  constructor(private toastrService: ToastrService) {}

  ngOnInit(): void {
    this.toastrService.toasts.subscribe(toasts => {
      this.toasts = toasts;
    });
  }

  getIcon(type: string): string {
    switch (type) {
      case 'success':
        return 'check_circle';
      case 'error':
        return 'error';
      case 'warning':
        return 'warning';
      case 'info':
        return 'info';
      default:
        return 'notifications';
    }
  }

  removeToast(id: string): void {
    this.toastrService.remove(id);
  }
}
