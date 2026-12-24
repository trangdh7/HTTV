import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PlayerDialogComponent } from '../../player/player-dialog.component';
import { AdminSidebarComponent } from './sidebar/admin-sidebar.component';
import { AdminTopbarComponent } from './topbar/admin-topbar.component';

/** Khung của khu vực admin: menu bên trái, thanh trên, nội dung ở giữa. */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, AdminSidebarComponent, AdminTopbarComponent, PlayerDialogComponent],
  templateUrl: './admin-layout.component.html',
  styleUrl: './admin-layout.component.scss',
})
export class AdminLayoutComponent {}
