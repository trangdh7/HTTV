import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { PLANS } from '../packages/plans';
import { AccountService } from './account.service';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, RouterLinkActive, BackLinkComponent],
  template: `
    <app-back-link />
    @if (account.loggedIn()) {
      <h1>{{ t('account.title') }}</h1>
      <nav>
        <a [routerLink]="i18n.link('profile')" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">{{ t('account.profile') }}</a>
        <a [routerLink]="i18n.link('profilePlan')" routerLinkActive="active">{{ t('account.plan') }}</a>
      </nav>

      <section>
        @if (tab() === 'goi') {
          @if (plan(); as p) {
            <h2>{{ t('account.planName', { name: t(p.name) }) }}</h2>
            <p>{{ t('account.expires', { duration: i18n.months(account.subscription()!.months), date: i18n.date(account.subscription()!.expires, { day: '2-digit', month: '2-digit', year: 'numeric' }) }) }}</p>
            <ul>
              @for (f of p.features; track f) { <li>{{ i18n.tr(f) }}</li> }
            </ul>
            <a class="action" [routerLink]="i18n.link('packages')">{{ t('account.change') }}</a>
          } @else {
            <p>{{ t('account.noPlan') }}</p>
            <a class="action" [routerLink]="i18n.link('packages')">{{ t('account.buy') }}</a>
          }
        } @else {
          <dl>
            <dt>{{ t('account.name') }}</dt><dd>{{ account.user().name }}</dd>
            <dt>{{ t('account.email') }}</dt><dd>{{ account.user().email }}</dd>
            <dt>{{ t('account.phone') }}</dt><dd>{{ account.user().phone || t('account.noPhone') }}</dd>
          </dl>
        }
      </section>
    } @else {
      <h1>{{ t('account.signedOut') }}</h1>
      <a class="action" [routerLink]="i18n.link('login')" [queryParams]="{ returnUrl: 'profile' }">{{ t('auth.login') }}</a>
    }
  `,
  styles: `
    :host { display: block; max-width: 720px; padding: 40px var(--gutter) 48px; }
    nav { display: flex; gap: 24px; border-bottom: 1px solid #333; }
    nav a { color: #aaa; text-decoration: none; font-weight: 700; padding: .6rem 0; }
    nav a.active { color: #fff; box-shadow: inset 0 -3px #e8374f; }
    section { margin-top: 24px; background: #181818; border-radius: 8px; padding: 1.25rem; }
    h2 { margin-top: 0; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 12px 32px; margin: 0; }
    dt { color: #aaa; }
    dd { margin: 0; overflow-wrap: anywhere; }
    ul { padding-left: 1.1rem; color: #ccc; line-height: 1.7; }
    .action {
      display: inline-block; background: #e8374f; color: #fff; border: 0; border-radius: 4px;
      text-decoration: none; font-weight: 700; padding: .7rem 1.1rem;
    }
  `,
})
export class ProfileComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  account = inject(AccountService);
  tab = input<string>();
  plan = computed(() => PLANS.find((p) => p.id === this.account.subscription()?.planId));
}
