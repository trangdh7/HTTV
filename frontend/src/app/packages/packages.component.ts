import { online, api, commit } from '../remote';
import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { IconComponent } from '../shared/icon.component';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountService } from '../account/account.service';
import { PromotionService } from './coupons';
import { COVERS, DURATIONS, PlanService, Plan, Duration } from './plans';

@Component({
  selector: 'app-packages',
  imports: [RouterLink, BackLinkComponent, IconComponent],
  template: `
    <app-back-link label="packages.back" />
    <div class="page">
      <h1>{{ t('packages.title') }}</h1>

      @if (plans.length) {
        <div class="columns">
          <div>
            <div class="plans" role="radiogroup" [attr.aria-label]="t('packages.title')">
              @for (p of plans; track p.id) {
                <label class="box plan" [class.selected]="p === plan()">
                  <span class="thumb" [style.--position]="covers[p.cover].position"></span>
                  <span class="info">
                    <strong>{{ tr(p.name) }}</strong>
                    <!-- Dòng mô tả ngắn: quyền lợi thứ hai, gói chỉ có một quyền lợi thì lấy dòng đó. -->
                    <span class="muted">{{ tr(p.features[1] || p.features[0]) }}</span>
                    <span><b>{{ money(p.prices[1]) }}</b> <span class="muted">{{ t('packages.perMonth') }}</span></span>
                  </span>
                  <input type="radio" name="plan" [checked]="p === plan()" (change)="choosePlan(p)" />
                </label>
              }
            </div>

            <h2 class="term-title">{{ t('packages.term') }}</h2>
            <div class="durations" role="radiogroup" [attr.aria-label]="t('packages.term')">
              @for (d of durations; track d) {
                <label class="box duration" [class.selected]="d === duration()">
                  <input type="radio" name="duration" [checked]="d === duration()" (change)="chooseDuration(d)" />
                  <span class="term">{{ i18n.months(d) }}
                    @if (d === duration()) { <app-icon name="check-circle" [size]="18" /> }
                  </span>
                  <b>{{ money(plan().prices[d]) }}</b>
                </label>
              }
            </div>
          </div>

          <aside class="box">
            <h2>{{ t('packages.info') }}</h2>
            <dl>
              <dt>{{ t('packages.selected') }}</dt><dd><b>{{ tr(plan().name) }}</b></dd>
              <dt>{{ t('packages.duration') }}</dt><dd><b>{{ i18n.months(duration()) }}</b></dd>
            </dl>

            <form (submit)="$event.preventDefault(); toggleCoupon(input.value)">
              <label for="coupon">{{ t('packages.coupon') }}</label>
              <div class="coupon">
                <span class="field">
                  <app-icon name="ticket" [size]="18" />
                  <input #input id="coupon" autocomplete="off" [value]="code()" [readonly]="!!code()" (input)="invalid.set(false)" />
                  @if (code()) { <span class="ok"><app-icon name="check-circle" [size]="18" /></span> }
                </span>
                <button class="secondary">{{ t(code() ? 'packages.remove' : 'packages.apply') }}</button>
              </div>
              @if (code()) {
                <p class="ok" role="status"><app-icon name="check" />{{ t('promo.applied', { code: code(), amount: money(discount()) }) }}</p>
              } @else if (invalid()) {
                <p class="error" role="alert">{{ t('packages.badCoupon') }}</p>
              }
            </form>

            <dl>
              <dt>{{ t('packages.original') }}</dt><dd>{{ money(price()) }}</dd>
              @if (discount()) {
                <dt>{{ t('packages.discount') }}</dt><dd class="ok"><b>−{{ money(discount()) }}</b></dd>
              }
            </dl>
            <dl class="total">
              <dt>{{ t('packages.total') }}</dt><dd>{{ money(total()) }}</dd>
            </dl>

            <button type="button" class="pay" [disabled]="processing()" (click)="register()">{{ t('packages.submit') }}</button>
            @if (confirmed()) {
              <p role="status">
                @if (account.loggedIn()) {
                  {{ t(online ? 'packages.pending' : 'packages.done') }} <a [routerLink]="i18n.link('profilePlan')">{{ t('packages.view') }}</a>
                } @else {
                  <a [routerLink]="i18n.link('login')" [queryParams]="{ returnUrl: 'packages' }">{{ t('packages.needLogin') }}</a>
                }
              </p>
            }
          </aside>
        </div>
      } @else {
        <p>{{ t('plan.empty') }}</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; padding: 24px var(--gutter) 48px; }
    .page { max-width: 1192px; margin: 0 auto; }
    h1 { margin: 0 0 28px; font-size: 2rem; }
    h2 { margin: 0; font-size: 1.3rem; }
    .columns { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 28px; align-items: start; }
    @media (max-width: 900px) { .columns { grid-template-columns: minmax(0, 1fr); } }

    .box { position: relative; background: #181a20; border: 1px solid #2a2d35; border-radius: 10px; }
    label.box { cursor: pointer; }
    .box.selected { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, #181a20); }
    label.box:focus-within { outline: 2px solid var(--accent-text); outline-offset: 2px; }
    .muted, dt { color: #9ca0aa; }

    .plans { display: grid; gap: 14px; }
    .plan { display: flex; align-items: center; gap: 20px; padding: 16px; }
    .thumb {
      flex: none; width: 154px; height: 86px; border-radius: 6px;
      background: url('/plan-covers.png') center var(--position) / auto 300%;
    }
    @media (max-width: 500px) { .thumb { width: 88px; } }
    .info { display: grid; gap: 6px; flex: 1; min-width: 0; }
    .info strong { font-size: 1.2rem; }
    .info b + .muted { margin-left: 12px; }
    .plan input { width: 20px; height: 20px; margin: 0 12px 0 0; accent-color: var(--accent); }

    .term-title { margin: 36px 0 18px; }
    .durations { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 14px; }
    .duration { display: grid; gap: 14px; padding: 20px 18px; }
    .duration input { position: absolute; opacity: 0; pointer-events: none; }
    .term { display: flex; justify-content: space-between; align-items: center; min-height: 18px; color: #9ca0aa; font-weight: 700; }
    .selected .term { color: var(--accent-text); }
    .duration b { font-size: 1.3rem; }

    aside { padding: 26px; }
    aside h2 { margin-bottom: 22px; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 18px 16px; margin: 0; padding: 22px 0; border-top: 1px solid #2a2d35; }
    dd { margin: 0; text-align: right; }
    form { padding: 24px 0; border-top: 1px solid #2a2d35; }
    form > label { display: block; margin-bottom: 12px; font-weight: 700; }
    .coupon { display: flex; gap: 12px; }
    .field {
      display: flex; flex: 1; min-width: 0; align-items: center; gap: 10px; padding: 0 14px;
      background: #111318; border: 1px solid #2a2d35; border-radius: 6px; color: #9ca0aa;
    }
    .field:focus-within { border-color: var(--accent); }
    .field input { flex: 1; min-width: 0; padding: .7rem 0; background: none; border: 0; outline: 0; color: #fff; text-transform: uppercase; }
    .secondary { padding: 0 24px; background: none; border: 1px solid #2a2d35; border-radius: 6px; color: #fff; font-weight: 700; }
    .ok { color: #4ade9b; }
    p.ok { display: flex; align-items: center; gap: 10px; margin: 18px 0 0; font-weight: 700; }
    .total { align-items: center; }
    .total dt { color: #fff; font-weight: 700; }
    .total dd { font-size: 1.6rem; font-weight: 800; }
    .pay { width: 100%; padding: .8rem; background: var(--accent); color: var(--on-accent); border: 0; border-radius: 6px; font-weight: 800; }
    .pay:hover { background: var(--accent-hover); }
    aside [role=status] a { color: var(--accent-text); }
  `,
})
export class PackagesComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  account = inject(AccountService);
  readonly plans = inject(PlanService).items().filter((p) => p.visible);
  readonly durations = DURATIONS;
  readonly covers = COVERS;

  plan = signal(this.plans[0]);
  duration = signal<Duration>(DURATIONS[0]);
  confirmed = signal(false);
  code = signal('');
  online = online;
  processing = signal(false);
  private savings = signal(0);
  private revision = 0;
  private offers = inject(PromotionService);
  private paidDiscount = signal<number | null>(null);
  invalid = signal(false);
  price = computed(() => this.plan().prices[this.duration()]);
  discount = computed(() => this.paidDiscount() ?? (online ? this.savings() : this.quote(this.code())));
  total = computed(() => this.price() - this.discount());

  constructor() {
    if (online && this.plans.length) void this.refreshPrice('');
  }

  private order(code:string) {
    return { planId:this.plan().id,months:this.duration(),code:code || undefined };
  }
  private async refreshPrice(code:string) {
    const revision = ++this.revision;
    this.savings.set(0);
    this.invalid.set(false);
    this.code.set('');
    if (!this.account.loggedIn()) {
      if (code) this.confirmed.set(true);
      return;
    }
    this.processing.set(true);
    try {
      const result = await api<{discount:number}>('subscriptions/quote','POST',this.order(code));
      if (revision===this.revision) {
        this.savings.set(result.discount);
        this.code.set(code);
      }
    } catch {
      if (revision===this.revision) this.invalid.set(true);
    } finally {
      if (revision===this.revision) this.processing.set(false);
    }
  }

  private quote(code: string) {
    return this.offers.quote(this.plan().id, this.price(), code,
      this.account.loggedIn() ? this.account.user().email : '',
      this.account.loggedIn() && !!this.account.subscription());
  }

  money(amount: number) {
    return this.t('packages.money', { amount: this.i18n.number(amount) });
  }

  /** Đang có mã thì gỡ, chưa có thì áp dụng mã vừa nhập. */
  toggleCoupon(value: string) {
    this.confirmed.set(false);
    this.paidDiscount.set(null);
    const code = this.code() ? '' : value.trim().toUpperCase();
    if (online) return void this.refreshPrice(code);
    const invalid = !!code && !this.quote(code);
    this.invalid.set(invalid);
    this.code.set(invalid ? '' : code);
  }

  async register() {
    if (this.account.loggedIn()) {
      if (this.paidDiscount() !== null) return;
      if (online) {
        if (this.processing()) return;
        this.processing.set(true);
        const revision = this.revision;
        const ok = await commit(async()=>{
          const order = await api<{discount:number}>('subscriptions','POST',this.order(this.code()));
          if (revision===this.revision) this.paidDiscount.set(order.discount);
        });
        if (revision===this.revision) {
          this.processing.set(false);
          this.confirmed.set(ok);
        }
        return;
      }
      const discount = this.discount();
      if (!this.offers.redeem(this.plan().id, this.price(), this.code(), this.account.user().email, !!this.account.subscription())) {
        this.invalid.set(true);
        this.code.set('');
        return;
      }
      this.paidDiscount.set(discount);
      this.account.subscribe(this.plan().id, this.duration());
    }
    this.confirmed.set(true);
  }

  choosePlan(plan: Plan) {
    this.plan.set(plan);
    this.paidDiscount.set(null);
    if (online) void this.refreshPrice(this.code());
    else if (this.code() && !this.quote(this.code())) this.code.set('');
    this.invalid.set(false);
    this.confirmed.set(false);
  }

  chooseDuration(duration: Duration) {
    this.duration.set(duration);
    if (online) void this.refreshPrice(this.code());
    this.paidDiscount.set(null);
    this.confirmed.set(false);
  }
}
