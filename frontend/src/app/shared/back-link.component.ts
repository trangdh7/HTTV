import { I18nService } from '../i18n/i18n.service';
import { Component, input, inject } from '@angular/core';
import type { Page } from '../i18n/pages';
import type { Key } from '../i18n/types';
import { RouterLink } from '@angular/router';
import { IconComponent } from './icon.component';

/** Nút quay về, đặt ở đầu mỗi trang con. */
@Component({
  selector: 'app-back-link',
  imports: [RouterLink, IconComponent],
  template: `<a [routerLink]="path() ?? i18n.link(to())"><app-icon name="chevron-left" />{{ t(label()) }}</a>`,
  styles: `
    :host { display: block; margin-bottom: 16px; }
    a { display: inline-flex; align-items: center; gap: 4px; color: #aaa; text-decoration: none; font-size: .9rem; }
    a:hover { color: #fff; }
  `,
})
export class BackLinkComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  to = input<Page>('home');
  /** Đường dẫn cố định, dùng cho khu vực admin (không đổi theo ngôn ngữ). */
  path = input<string>();
  label = input<Key>('nav.home');
}
