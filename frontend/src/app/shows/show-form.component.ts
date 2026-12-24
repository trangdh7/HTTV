import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import type { Key } from '../i18n/types';
import { ShowService } from './show.service';

@Component({
  selector: 'app-show-form',
  imports: [ReactiveFormsModule, BackLinkComponent],
  template: `
    <app-back-link to="shows" label="shows.list" />
    <h2>{{ t(id() ? 'shows.editTitle' : 'shows.add') }}</h2>
    <form class="card" [formGroup]="form" (ngSubmit)="submit()">
      <label>{{ t('shows.name') }} <input formControlName="title" /></label>
      <label>{{ t('shows.genre') }} <input formControlName="genre" /></label>
      <label>{{ t('shows.year') }} <input type="number" formControlName="year" /></label>
      <label>{{ t('shows.rating') }} <input type="number" step="0.1" formControlName="rating" /></label>
      <label>{{ t('shows.description') }} <textarea rows="4" formControlName="description"></textarea></label>
      @if (error()) {
        <p class="error">{{ t($any(error())) }}</p>
      }
      <button type="submit" [disabled]="form.invalid || saving()">{{ t('shows.save') }}</button>
    </form>
  `,
  styles: 'form, label { display: flex; flex-direction: column; gap: .25rem; } form { gap: .75rem; }',
})
export class ShowFormComponent implements OnInit {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private service = inject(ShowService);
  private router = inject(Router);
  private fb = inject(FormBuilder).nonNullable;

  id = input<string>();
  saving = signal(false);
  error = signal<Key | ''>('');

  form = this.fb.group({
    title: ['', [Validators.required, Validators.pattern(/\S/)]],
    genre: ['', [Validators.required, Validators.pattern(/\S/)]],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(1900), Validators.max(2100)]],
    rating: [0, [Validators.required, Validators.min(0), Validators.max(10)]],
    description: [''],
  });

  ngOnInit() {
    const id = this.id();
    if (!id) return;
    // Khoá form đến khi tải xong để không ghi đè dữ liệu bằng giá trị mặc định.
    this.form.disable();
    this.service.get(id).subscribe({
      next: (show) => {
        this.form.patchValue(show);
        this.form.enable();
      },
      error: () => this.error.set('shows.loadError'),
    });
  }

  submit() {
    if (this.form.invalid || this.form.disabled) return;
    this.saving.set(true);
    this.service.save(this.form.getRawValue(), this.id()).subscribe({
      next: (show) => this.router.navigateByUrl(this.i18n.link('show', show.id)),
      error: () => {
        this.saving.set(false);
        this.error.set('shows.saveError');
      },
    });
  }
}
