import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, of, startWith, switchMap, tap } from 'rxjs';
import { Show } from './show';
import { ShowService } from './show.service';

@Component({
  selector: 'app-show-list',
  imports: [ReactiveFormsModule, RouterLink, BackLinkComponent, IconComponent],
  template: `
    <app-back-link />
    <p><a [routerLink]="i18n.link('showNew')" style="color: var(--accent-text)"><app-icon name="plus" /> {{ t('shows.add') }}</a></p>
    <form [formGroup]="filter" (submit)="$event.preventDefault()">
      <input formControlName="q" [placeholder]="t('shows.searchName')" [attr.aria-label]="t('shows.searchNameLabel')" />
      <select formControlName="genre" [attr.aria-label]="t('shows.genre')">
        <option value="">{{ t('shows.allGenres') }}</option>
        @for (g of genres(); track g) {
          <option [value]="g">{{ g }}</option>
        }
      </select>
    </form>

    @if (error()) {
      <p class="error">{{ t('shows.loadListError') }}</p>
    }
    @for (show of shows(); track show.id) {
      <a class="card" [routerLink]="i18n.link('show', show.id)">
        <strong>{{ show.title }}</strong>
        <div>{{ show.genre }} · {{ show.year }} · <app-icon name="star" [size]="14" /> {{ show.rating }}</div>
      </a>
    } @empty {
      @if (!error()) {
        <p>{{ t('shows.empty') }}</p>
      }
    }
  `,
  styles: 'form { display: flex; gap: .5rem; margin-bottom: 1rem; } input { flex: 1; }',
})
export class ShowListComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private service = inject(ShowService);

  filter = new FormGroup({
    q: new FormControl('', { nonNullable: true }),
    genre: new FormControl('', { nonNullable: true }),
  });
  genres = toSignal(this.service.genres().pipe(catchError(() => of([]))), { initialValue: [] });
  shows = signal<Show[]>([]);
  error = signal(false);

  constructor() {
    this.filter.valueChanges
      .pipe(
        debounceTime(250),
        startWith(null),
        tap(() => this.error.set(false)),
        switchMap(() => {
          const { q, genre } = this.filter.getRawValue();
          return this.service.list(q, genre).pipe(
            catchError(() => {
              this.error.set(true);
              return of([]);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((shows) => this.shows.set(shows));
  }
}
