import { online, signIn, commit } from '../remote';
import { I18nService } from '../i18n/i18n.service';
import { Component, inject, input } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AccountService } from '../account/account.service';
import { AuthFrameComponent } from '../shared/auth-frame.component';
import { BackLinkComponent } from '../shared/back-link.component';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, BackLinkComponent, AuthFrameComponent],
  template: `
    <app-back-link />
    <app-auth-frame>
      <h1>{{ t('auth.login') }}</h1>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>{{ t('account.email') }}
          <input type="email" formControlName="email" autocomplete="email" />
          @if (invalid('email')) { <small>{{ t('auth.badEmail') }}</small> }
        </label>
        <label>{{ t('auth.password') }}
          <input type="password" formControlName="password" autocomplete="current-password" />
          @if (invalid('password')) { <small>{{ t('auth.badPassword') }}</small> }
        </label>
        <button type="submit">{{ t('auth.login') }}</button>
      </form>
      <div class="links">
        <a [routerLink]="i18n.link('forgot')">{{ t('auth.forgotLink') }}</a>
        <a [routerLink]="i18n.link('register')" queryParamsHandling="preserve">{{ t('auth.create') }}</a>
      </div>
      <p class="note">{{ t('auth.demo') }}</p>
    </app-auth-frame>
  `,
  styleUrl: './auth.scss',
})
export class LoginComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private fb = inject(FormBuilder).nonNullable;
  private account = inject(AccountService);
  private router = inject(Router);

  returnUrl = input<string>();
  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  async submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    if (online) {
      const ok = await commit(()=>signIn(this.form.getRawValue()));
      if (ok) location.assign(this.i18n.link(this.returnUrl()==='packages' ? 'packages' : this.returnUrl()==='profile' ? 'profile' : 'home'));
      return;
    }
    this.account.login(this.form.getRawValue().email);
    // returnUrl là tên trang (ví dụ 'packages') để đúng ở mọi ngôn ngữ.
    this.router.navigateByUrl(this.i18n.link(this.returnUrl() === 'packages' ? 'packages' : this.returnUrl() === 'profile' ? 'profile' : 'home'));
  }

  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
}
