import { OfferStatusComponent } from './offer-status.component';
import { PromotionHeaderComponent } from './promotion-header.component';
import { Component, inject, signal, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../i18n/i18n.service';
import { Campaign, Coupon, PromotionService, day } from '../../packages/coupons';
import { PlanService } from '../../packages/plans';
import { IconComponent } from '../../shared/icon.component';
import { AdminPagerComponent } from '../pager/admin-pager.component';
import { PromotionEditorComponent } from './promotion-editor.component';

@Component({
  imports: [OfferStatusComponent, PromotionHeaderComponent, FormsModule, IconComponent, AdminPagerComponent, PromotionEditorComponent],
  templateUrl: './promotions.component.html',
  styleUrl: './promotions.component.scss',
  host: { '(document:click)': 'menu = null', '(document:keydown.escape)': 'menu = null' },
})
export class PromotionsComponent implements OnDestroy {
  i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  db = inject(PromotionService);
  plans = inject(PlanService);
  codes = false;
  page = 1;
  query = '';
  group = '';
  status = '';
  campaign = '';
  menu: string | null = null;
  draft?: Campaign | Coupon;
  message = signal('');
  timer?: ReturnType<typeof setTimeout>;
  readonly groups = ['first', 'member', 'everyone'] as const;
  readonly periods = ['active', 'upcoming', 'ended'] as const;
  readonly statuses = ['available', 'paused', 'spent', 'expired', 'upcoming'] as const;

  tab(codes: boolean) {
    this.codes = codes;
    this.page = 1;
    this.query = this.group = this.campaign = this.status = '';
  }

  range(c: Campaign) {
    const [y,m,d] = c.start.split('-');
    return `${d}/${m}${c.end.startsWith(y) ? '' : '/' + y} – ${this.date(c.end)}`;
  }

  date(value: string) { return value.split('-').reverse().join('/'); }
  money(amount: number) { return this.t('packages.money', { amount: this.i18n.number(amount) }); }
  value(c: Campaign) { return c.percent ? c.amount + '%' : this.money(c.amount); }
  plan(c: Campaign) {
    return this.tr(this.plans.items().find(p => p.id === c.plan)?.name ?? 'promo.plans');
  }
  audience(k: Coupon) {
    return k.recipient ? 'member' : this.db.campaign(k.campaign).first ? 'first' : 'everyone';
  }
  get featured() {
    return this.db.coupons().find(k => this.db.status(k) === 'available');
  }
  match(text: string) {
    const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
    return fold(text).includes(fold(this.query.trim()));
  }
  get campaigns() {
    return this.db.campaigns().filter(c => this.match(this.tr(c.name)) && (!this.status || this.db.period(c) === this.status));
  }
  get coupons() {
    return this.db.coupons().filter(k => this.match(k.code + ' ' + k.recipient) &&
      (!this.campaign || this.campaign === k.campaign) && (!this.group || this.group === this.audience(k)) &&
      (!this.status || this.status === this.db.status(k)));
  }
  get pages() { return Math.max(1, Math.ceil(this.coupons.length / 5)); }

  createCampaign() {
    this.draft = { id: '', name: '', plan: '', start: day(), end: day(7), percent: true, amount: 10,
      cap: 0, first: false, automatic: false, icon: 'gift' };
  }
  createCode() {
    const c = this.db.campaigns().find(c => !c.automatic && this.db.period(c) !== 'ended' && !c.first)
      ?? this.db.campaigns().find(c => !c.automatic && this.db.period(c) !== 'ended');
    if (!c) return this.notify(this.t('promo.noCampaign'));
    this.draft = { id: '', code: '', recipient: '', used: 0, perUser: 1, limit: 1, paused: false, campaign: c.id, accounts: [] };
  }
  edit(row: Campaign | Coupon) { this.draft = structuredClone(row); }
  async pause(k: Coupon) {
    if (!await this.db.saveCoupon({ ...k, paused: !k.paused })) this.notify(this.t('admin.saveFailed'));
    this.page = Math.min(this.page, this.pages);
  }
  saved(code: string) {
    this.tab(!!this.draft && 'code' in this.draft);
    this.draft = undefined;
    if (code) void this.copy(code);
    else this.notify(this.t('promo.saved'));
  }
  async copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      this.notify(this.t('promo.copied', { code }));
    } catch { this.notify(this.t('promo.failed', { code })); }
  }
  notify(message: string) {
    this.message.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.message.set(''), 3500);
  }
  ngOnDestroy() { clearTimeout(this.timer); }
}
