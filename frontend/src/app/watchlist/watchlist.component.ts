import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlayerService } from '../player/player.service';
import { ProgramGridComponent } from '../shared/program-grid.component';

@Component({
  selector: 'app-watchlist',
  imports: [RouterLink, ProgramGridComponent, BackLinkComponent],
  template: `
    <app-back-link />
    <h1>{{ t('nav.watchlist') }}</h1>
    @if (programs().length) {
      <app-program-grid [programs]="programs()" />
    } @else {
      <div class="empty">
        <p>{{ t('watchlist.empty') }}</p>
        <a [routerLink]="i18n.link('tv')">{{ t('watchlist.explore') }}</a>
      </div>
    }
  `,
  styles: `
    :host { display: block; padding: 40px var(--gutter) 48px; }
    h1 { margin: 0 0 28px; }
    .empty {
      min-height: 250px; display: flex; flex-direction: column; justify-content: center; align-items: center;
      padding: 1rem; background: #181818; text-align: center; color: #ccc;
    }
    .empty a { background: var(--accent); color: var(--on-accent); text-decoration: none; font-weight: 700; border-radius: 4px; padding: .7rem 1.1rem; }
  `,
})
export class WatchlistComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private player = inject(PlayerService);
  programs = computed(() => [...this.player.saved().values()]);
}
