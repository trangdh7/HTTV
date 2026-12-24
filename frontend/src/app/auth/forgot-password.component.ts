import { I18nService } from '../i18n/i18n.service';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthFrameComponent } from '../shared/auth-frame.component';
import { BackLinkComponent } from '../shared/back-link.component';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, BackLinkComponent, AuthFrameComponent],
  template: `
    <app-back-link />
    <app-auth-frame>
      <h1>{{ t('auth.forgot') }}</h1>
      @if (sentTo()) {
        <p role="status">{{ t('auth.sent', { email: sentTo() }) }}</p>
      } @else {
        <p>{{ t('auth.forgotHint') }}</p>
        <form [formGroup]="form" (ngSubmit)="submit()">
        <label>{{ t('account.email') }}
          <input type="email" formControlName="email" autocomplete="email" />
          @if (invalid('email')) { <small>{{ t('auth.badEmail') }}</small> }
        </label>
          <button type="submit">{{ t('auth.send') }}</button>
        </form>
      }
      <div class="links">
        <a [routerLink]="i18n.link('login')">{{ t('auth.backToLogin') }}</a>
      </div>
    </app-auth-frame>
  `,
  styleUrl: './auth.scss',
})
export class ForgotPasswordComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private fb = inject(FormBuilder).nonNullable;

  sentTo = signal('');
  form = this.fb.group({ email: ['', [Validators.required, Validators.email]] });

  submit() {
    this.form.markAllAsTouched();
    if (this.form.valid) this.sentTo.set(this.form.getRawValue().email);
  }

  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
}
