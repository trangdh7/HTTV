import { LanguageSwitcherComponent } from './language-switcher.component';
import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { Component, ElementRef, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AccountService } from '../account/account.service';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, IconComponent, LanguageSwitcherComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  host: {
    '(document:click)': 'closeOnOutside($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class HeaderComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  account = inject(AccountService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);

  open = signal(false);

  closeOnOutside(event: Event) {
    if (!this.host.nativeElement.querySelector('.user')?.contains(event.target as Node)) this.open.set(false);
  }

  logout() {
    this.open.set(false);
    this.account.logout();
    this.router.navigateByUrl(this.i18n.link('home'));
  }
}
