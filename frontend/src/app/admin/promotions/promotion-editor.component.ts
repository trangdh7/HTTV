import { AfterViewInit, Component, ElementRef, inject, input, OnInit, output, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../i18n/i18n.service';
import { Campaign, Coupon, PromotionService } from '../../packages/coupons';
import { PlanService } from '../../packages/plans';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-promotion-editor',
  imports: [FormsModule, IconComponent],
  templateUrl: './promotion-editor.component.html',
  styleUrl: './promotion-editor.component.scss',
})
export class PromotionEditorComponent implements OnInit, AfterViewInit {
  item = input.required<Coupon | Campaign>();
  closed = output<void>();
  saved = output<string>();
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  db = inject(PromotionService);
  plans = inject(PlanService);
  i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  coupon?: Coupon;
  campaign?: Campaign;
  specific = false;
  error = '';
  icons = ['gift','trophy','flag','video'] as const;

  ngOnInit() {
    const row = this.item();
    if ('code' in row) {
      this.coupon = { ...row };
      this.specific = !!row.recipient;
    } else this.campaign = { ...row, name: this.tr(row.name) };
  }
  ngAfterViewInit() { this.dialog().nativeElement.showModal(); }
  get hasCodes() { return this.db.coupons().some(k => k.campaign === this.item().id); }
  plan(c: Campaign) { return this.tr(this.plans.items().find(p => p.id === c.plan)?.name ?? 'promo.plans'); }
  discount(c: Campaign) {
    return c.percent ? c.amount + '%' : this.t('packages.money', { amount: this.i18n.number(c.amount) });
  }
  date(s: string) { return s.split('-').reverse().join('/'); }
  generate(k: Coupon) {
    do { k.code = crypto.randomUUID().slice(0, 8).toUpperCase(); }
    while (!this.db.validCode(k.code, k.id));
    this.error = '';
  }

  async submit() {
    const k = this.coupon;
    const c = this.campaign;
    this.error = this.t('admin.saveFailed');
    if (k) {
      const recipient = this.specific ? k.recipient.trim() : '';
      if (!this.db.validCode(k.code, k.id) || (this.specific && !recipient) || k.limit < k.perUser || k.limit < k.used) {
        this.error = this.t('promo.badCode');
        return;
      }
      const saved = this.db.saveCoupon({ ...k, recipient, id: k.id || crypto.randomUUID() });
      if (typeof saved==='boolean' ? saved : await saved) this.saved.emit(k.id ? '' : k.code);
    } else if (c) {
      if (!c.name.trim() || c.start > c.end || (c.percent && c.amount > 100)) {
        this.error = this.t('promo.invalid');
        return;
      }
      const original = this.item() as Campaign;
      const name = c.name.trim() === this.tr(original.name) ? original.name : c.name.trim();
      const saved = this.db.saveCampaign({ ...c, name, cap: c.percent ? c.cap : 0, id: c.id || crypto.randomUUID() });
      if (typeof saved==='boolean' ? saved : await saved) this.saved.emit('');
    }
  }
}
