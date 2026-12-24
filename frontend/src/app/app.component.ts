import { online, remote } from './remote';
import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { I18nService } from './i18n/i18n.service';
import { HeaderComponent } from './layout/header.component';
import { PlayerDialogComponent } from './player/player-dialog.component';

const isAdminUrl = (url: string) => /^\/admin([/?#]|$)/.test(url);

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent, PlayerDialogComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private router = inject(Router);
  // Tạo sớm để theo dõi đường dẫn ngay từ lần điều hướng đầu tiên.
  private i18n = inject(I18nService);

  constructor() {
    if (online && remote.admin) {
      this.router.events.subscribe(e=>{
        if (e instanceof NavigationEnd && !isAdminUrl(e.urlAfterRedirects)) location.reload();
      });
    }
  }

  private location = inject(Location);

  // Khu vực admin có khung riêng nên ẩn header và trình phát của người dùng.
  isAdmin = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => isAdminUrl(e.urlAfterRedirects)),
    ),
    { initialValue: isAdminUrl(this.location.path()) },
  );

  isShowPage = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => this.isShowRoute()),
    ),
    { initialValue: false },
  );

  private isShowRoute() {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return String(route.data['page']).startsWith('show');
  }
}
