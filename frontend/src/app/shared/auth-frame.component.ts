import { Component, inject } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from './icon.component';

/** Khung chung của các trang tài khoản: cột giới thiệu bên trái, form (ng-content) bên phải. */
@Component({
  selector: 'app-auth-frame',
  imports: [IconComponent],
  template: `
    <div class="frame">
      <aside>
        <span class="play"><app-icon name="play" [size]="26" /></span>
        <h2>{{ t('auth.promoTitle') }}</h2>
        <ul>
          <li><app-icon name="check" [size]="18" />{{ t('auth.promoLive') }}</li>
          <li><app-icon name="check" [size]="18" />{{ t('auth.promoSchedule') }}</li>
          <li><app-icon name="check" [size]="18" />{{ t('auth.promoWatchlist') }}</li>
        </ul>
      </aside>
      <div class="content"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .frame { display: grid; grid-template-columns: 1fr 1fr; max-width: 920px; margin: 0 auto; overflow: hidden;
      background: #181818; border: 1px solid #2a2a2a; border-radius: 14px; box-shadow: 0 24px 60px #0009; }
    aside { display: flex; flex-direction: column; justify-content: center; gap: 20px; padding: 40px;
      background: radial-gradient(circle at 85% 10%, color-mix(in srgb, var(--accent-text) 40%, transparent), transparent 55%), linear-gradient(150deg, color-mix(in srgb, var(--accent) 70%, #000), color-mix(in srgb, var(--accent) 30%, #000) 55%, color-mix(in srgb, var(--accent) 12%, #000)); }
    .play { display: grid; place-items: center; width: 60px; height: 60px; border-radius: 50%; background: #ffffff26; border: 1px solid #ffffff55; }
    h2 { margin: 0; font-size: 1.9rem; line-height: 1.25; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; color: #ffe3e7; }
    li { display: flex; align-items: center; gap: 10px; }
    .content { display: flex; flex-direction: column; justify-content: center; padding: 40px; }
    @media (max-width: 800px) {
      .frame { grid-template-columns: 1fr; max-width: 440px; }
      aside { display: none; }
      .content { padding: 24px; }
    }
  `,
})
export class AuthFrameComponent {
  t = inject(I18nService).t;
}
