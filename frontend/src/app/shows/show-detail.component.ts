import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { Key } from '../i18n/types';
import { Show } from './show';
import { ShowService } from './show.service';

@Component({
  selector: 'app-show-detail',
  imports: [RouterLink, BackLinkComponent, IconComponent],
  template: `
    <app-back-link to="shows" label="shows.list" />
    @if (error()) {
      <p class="error">{{ t($any(error())) }}</p>
    }
    @if (show(); as s) {
      <article class="card">
        <h2>{{ s.title }}</h2>
        <p>{{ s.genre }} · {{ s.year }} · <app-icon name="star" [size]="14" /> {{ s.rating }}</p>
        <p>{{ s.description }}</p>
        <a [routerLink]="i18n.link('showEdit', s.id)">{{ t('shows.edit') }}</a>
        <button type="button" (click)="remove(s)">{{ t('shows.delete') }}</button>
      </article>
    }
  `,
})
export class ShowDetailComponent implements OnInit {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private service = inject(ShowService);
  private router = inject(Router);

  id = input.required<string>();
  show = signal<Show | undefined>(undefined);
  error = signal<Key | ''>('');

  ngOnInit() {
    this.service.get(this.id()).subscribe({
      next: (s) => this.show.set(s),
      error: () => this.error.set('shows.loadError'),
    });
  }

  remove(show: Show) {
    if (!confirm(this.t('shows.confirmDelete', { title: show.title }))) return;
    this.service.remove(show.id).subscribe({
      next: () => this.router.navigateByUrl(this.i18n.link('shows')),
      error: () => this.error.set('shows.deleteError'),
    });
  }
}
