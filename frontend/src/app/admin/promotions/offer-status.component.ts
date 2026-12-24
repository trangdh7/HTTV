import { Component, inject, input } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import type { PromotionService } from '../../packages/coupons';

type Status = ReturnType<PromotionService['period']> | ReturnType<PromotionService['status']>;

@Component({
  selector: 'app-offer-status',
  host: { '[class]': 'state()' },
  template: `{{ tr('promo.' + state()) }}`,
  styles: `
    :host { display:inline-flex; align-items:center; gap:8px; font-weight:650; font-size:12px; white-space:nowrap;
      box-sizing:border-box; height:26px; padding:0 14px 0 10px; border-radius:20px; background:#292c34; color:#abb2c0; }
    :host::before { content:''; width:6px; height:6px; background:currentColor; border-radius:50%; }
    :host(.active),:host(.available) { background:#16312c; color:#50e1b2; }
    :host(.upcoming) { background:#1a283e; color:#79b6ff; }
    :host(.paused) { background:#382e23; color:#ffc561; }
  `,
})
export class OfferStatusComponent {
  state = input.required<Status>();
  tr = inject(I18nService).tr;
}
