import { Component, inject, input, output } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { day, PromotionService } from '../../packages/coupons';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-promotion-header',
  imports: [IconComponent],
  template: `
    <header>
      <h1>{{ t('plan.promo') }}</h1>
      <button (click)="newCode.emit()"><app-icon name="gift" [size]="18" />{{ t('promo.create') }}</button>
      <button class="add" (click)="newCampaign.emit()"><app-icon name="plus" [size]="18" />{{ t('promo.new') }}</button>
    </header>
    <nav>
      <button [attr.aria-pressed]="!codes()" (click)="changeTab.emit(false)">{{ t('promo.campaigns') }}<b>{{ db.campaigns().length }}</b></button>
      <button [attr.aria-pressed]="codes()" (click)="changeTab.emit(true)">{{ t('promo.codes') }}<b>{{ db.coupons().length }}</b></button>
      <time><app-icon name="calendar" />{{ today() }}</time>
    </nav>
  `,
  styles: `
    :host { display:block; }
    * { box-sizing:border-box; }
    header, nav, time, button { display:flex; align-items:center; gap:12px; }
    h1 { margin:0; letter-spacing:-.03em; }
    h1 { font-size:30px; }
    h1 { margin-right:auto; }
    button { background:none; color:inherit; border:none; font-weight:650; justify-content:center; border-radius:8px; }
    header { flex-wrap:wrap; }
    header button { height:43px; padding:0 14px; border:1px solid #333641; border-radius:9px; }
    header button { min-width:170px; gap:18px; }
    .add { background:#22242c; }
    button:hover { background:#ffffff10; }
    nav { margin:15px 0 26px; gap:35px; color:var(--muted); border-bottom:2px solid #20222b; }
    nav button { height:55px; margin-bottom:-2px; border-radius:0; padding:0; gap:24px; font-size:15px; border-bottom:3px solid transparent; }
    nav b { font-size:12px; background:#262932; padding:3px 10px; border-radius:5px; }
    [aria-pressed=true] {
      border-color:var(--admin-accent); color:white;
      b { color:#ff6379; background:#4a222e; }
    }
    time { margin-left:auto; gap:28px; }
    @container (max-width:840px) { time { display:none; } }
    @container (max-width:520px) {
      h1 { width:100%; }
      header button { min-width:0; gap:6px; padding:0 8px; font-size:13px; }
      nav,nav button { gap:8px; font-size:13px; }
    }
  `,
})
export class PromotionHeaderComponent {
  codes = input.required<boolean>();
  changeTab = output<boolean>();
  newCode = output<void>();
  newCampaign = output<void>();
  db = inject(PromotionService);
  i18n = inject(I18nService);
  t = this.i18n.t;
  today = () => this.i18n.date(day(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
}
