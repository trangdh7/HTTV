import { online, signIn } from '../../remote';
import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { I18nService } from '../../i18n/i18n.service';
import { LanguageSwitcherComponent } from '../../layout/language-switcher.component';
import { AdminAuthService, DEMO_ADMIN } from '../admin-auth.service';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule, LanguageSwitcherComponent],
  templateUrl: './admin-login.component.html',
  styleUrl: './admin-login.component.scss',
})
export class AdminLoginComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private fb = inject(FormBuilder).nonNullable;
  private auth = inject(AdminAuthService);
  private router = inject(Router);

  online = online;
  demo = DEMO_ADMIN;
  returnUrl = input<string>();
  failed = signal(false);
  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  async submit() {
    this.form.markAllAsTouched();
    this.failed.set(false);
    if (this.form.invalid) return;
    const { email, password } = this.form.getRawValue();
    if (online) {
      try { await signIn({email,password},false,true); }
      catch { this.failed.set(true); return; }
      const target = this.returnUrl();
      location.assign(target?.startsWith('/admin/') ? target : '/admin');
      return;
    }
    if (!this.auth.login(email, password)) return this.failed.set(true);
    // Chỉ quay lại trang nằm trong khu vực admin.
    const url = this.returnUrl();
    this.router.navigateByUrl(url?.startsWith('/admin') ? url : '/admin');
  }

  invalid(name: keyof typeof this.form.controls) {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }
}
