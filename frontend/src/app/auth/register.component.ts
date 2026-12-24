import { online, signIn, commit } from '../remote';
import { I18nService } from '../i18n/i18n.service';
import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AccountService } from '../account/account.service';
import { AuthFrameComponent } from '../shared/auth-frame.component';
import { BackLinkComponent } from '../shared/back-link.component';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, BackLinkComponent, AuthFrameComponent],
  template: `
    <app-back-link />
    <app-auth-frame>
      <h1>{{ t('auth.register') }}</h1>
      <form [formGroup]="form" (ngSubmit)="submit()">
        <label>{{ t('account.name') }}
          <input type="text" formControlName="name" autocomplete="name" />
          @if (invalid('name')) { <small>{{ t('auth.badName') }}</small> }
        </label>
        <label>{{ t('account.email') }}
          <input type="email" formControlName="email" autocomplete="email" />
          @if (invalid('email')) { <small>{{ t('auth.badEmail') }}</small> }
        </label>
        <label>{{ t('account.phone') }}
          <input type="tel" formControlName="phone" autocomplete="tel" />
          @if (invalid('phone')) { <small>{{ t('auth.badPhone') }}</small> }
        </label>
        <label>{{ t('auth.password') }}
          <input type="password" formControlName="password" autocomplete="new-password" />
          @if (invalid('password')) { <small>{{ t('auth.badPassword') }}</small> }
        </label>
        <label>{{ t('auth.confirm') }}
          <input type="password" formControlName="confirm" autocomplete="new-password" />
          @if (invalid('confirm')) { <small>{{ t('auth.needConfirm') }}</small> }
        </label>
        @if (mismatch()) { <small role="alert">{{ t('auth.mismatch') }}</small> }
        <button type="submit">{{ t('auth.register') }}</button>
      </form>
      <div class="links">
        <span>{{ t('auth.haveAccount') }} <a [routerLink]="i18n.link('login')" queryParamsHandling="preserve">{{ t('auth.login') }}</a></span>
      </div>
      <p class="note">{{ t('auth.demo') }}</p>
    </app-auth-frame>
  `,
  styleUrl: './auth.scss',
})
export class RegisterComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private fb = inject(FormBuilder).nonNullable;
  private account = inject(AccountService);
  private router = inject(Router);

  returnUrl = input<string>();
  mismatch = signal(false);
  form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^0\d{9}$/)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirm: ['', Validators.required],
  });

  async submit() {
    this.form.markAllAsTouched();
    const { name, email, phone, password, confirm } = this.form.getRawValue();
    this.mismatch.set(!!confirm && password !== confirm);
    if (this.form.invalid || this.mismatch()) return;
    if (online) {
      const ok = await commit(()=>signIn({name:name.trim(),email,phone,password},true));
      if (ok) location.assign(this.i18n.link(this.returnUrl()==='packages' ? 'packages' : this.returnUrl()==='profile' ? 'profile' : 'profile'));
      return;
    }
    this.account.register({ name: name.trim(), email, phone });
    // returnUrl là tên trang (ví dụ 'packages') để đúng ở mọi ngôn ngữ.
    this.router.navigateByUrl(this.i18n.link(this.returnUrl() === 'packages' ? 'packages' : this.returnUrl() === 'profile' ? 'profile' : 'profile'));
  }

  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
}
