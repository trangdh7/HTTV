import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountService } from '../account/account.service';
import { DURATIONS, PLANS, Plan } from './plans';

@Component({
  selector: 'app-packages',
  imports: [RouterLink, BackLinkComponent],
  template: `
    <app-back-link />
    <h1>{{ t('packages.title') }}</h1>

    <h2>{{ t('packages.step1') }}</h2>
    <div class="durations">
      @for (d of durations; track d.months) {
        <button type="button" [class.selected]="d === duration()" [attr.aria-pressed]="d === duration()" (click)="chooseDuration(d)">
          {{ i18n.months(d.months) }}
          @if (d.discount) { <small>-{{ d.discount }}%</small> }
        </button>
      }
    </div>

    <h2>{{ t('packages.step2') }}</h2>
    <div class="plans">
      @for (p of plans; track p.id) {
        <button type="button" class="plan" [class.selected]="p === plan()" [attr.aria-pressed]="p === plan()" (click)="choosePlan(p)">
          <strong>{{ t(p.name) }}</strong>
          <span class="price">{{ t('packages.money', { amount: i18n.number(monthly(p)) }) }}<small>{{ t('packages.perMonth') }}</small></span>
          <ul>
            @for (f of p.features; track f) { <li>{{ tr(f) }}</li> }
          </ul>
        </button>
      }
    </div>

    <div class="summary">
      <div>
        <p>{{ t('packages.summary', { name: t(plan().name), duration: i18n.months(duration().months) }) }}</p>
        <p class="total">{{ t('packages.money', { amount: i18n.number(total()) }) }}</p>
      </div>
      <button type="button" class="pay" (click)="register()">{{ t('packages.submit') }}</button>
    </div>
    @if (confirmed()) {
      <p role="status">
        @if (account.loggedIn()) {
          {{ t('packages.done') }} <a [routerLink]="i18n.link('profilePlan')">{{ t('packages.view') }}</a>
        } @else {
          <a [routerLink]="i18n.link('login')" [queryParams]="{ returnUrl: 'packages' }">{{ t('packages.needLogin') }}</a>
        }
      </p>
    }
  `,
  styles: `
    :host { display: block; max-width: 960px; padding: 40px var(--gutter) 48px; }
    [role=status] a { color: #ff6b7d; }
    h2 { margin: 32px 0 16px; font-size: 1.1rem; }
    button { color: #fff; background: #1c1c1c; border: 2px solid #333; border-radius: 8px; }
    button.selected { border-color: #e8374f; background: #2a161a; }
    .durations { display: flex; flex-wrap: wrap; gap: 12px; }
    .durations button { padding: .6rem 1.2rem; }
    small { color: #aaa; font-size: .8rem; }
    .plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; }
    .plan { display: flex; flex-direction: column; gap: 12px; padding: 1.25rem; text-align: left; }
    .plan strong { font-size: 1.25rem; }
    .price { font-size: 1.6rem; font-weight: 800; }
    ul { margin: 0; padding-left: 1.1rem; color: #ccc; line-height: 1.7; }
    .summary {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px;
      margin-top: 32px; padding: 1rem 1.25rem; background: #181818; border-radius: 8px;
    }
    .summary p { margin: 4px 0; }
    .total { font-size: 1.6rem; font-weight: 800; }
    .pay { background: #e8374f; border: 0; font-weight: 800; padding: .8rem 2rem; }
  `,
})
export class PackagesComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  account = inject(AccountService);
  readonly plans = PLANS;
  readonly durations = DURATIONS;

  plan = signal(PLANS[1]);
  duration = signal(DURATIONS[0]);
  confirmed = signal(false);
  total = computed(() => this.monthly(this.plan()) * this.duration().months);

  monthly(plan: Plan) {
    return Math.round((plan.price * (100 - this.duration().discount)) / 100);
  }

  register() {
    if (this.account.loggedIn()) this.account.subscribe(this.plan().id, this.duration().months);
    this.confirmed.set(true);
  }

  choosePlan(plan: Plan) {
    this.plan.set(plan);
    this.confirmed.set(false);
  }

  chooseDuration(duration: (typeof DURATIONS)[number]) {
    this.duration.set(duration);
    this.confirmed.set(false);
  }
}
