import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { Component, inject, input } from '@angular/core';
import { PlayerService } from '../player/player.service';
import { RouterLink } from '@angular/router';
import { CarouselComponent } from './carousel.component';
import { Tile, background } from './tile';

@Component({
  selector: 'app-match-row',
  imports: [CarouselComponent, RouterLink, IconComponent],
  template: `
    <div class="heading">
      <h2>{{ tr(heading()) }}</h2>
      @if (schedule()) { <a [routerLink]="i18n.link('tv')">{{ t('home.schedule') }} <app-icon name="chevron-right" /></a> }
    </div>
    <app-carousel [label]="tr(heading())">
      @for (m of items(); track $index) {
        <article [attr.aria-label]="tr(m.title)" tabindex="0" role="button"
          (click)="player.open({ title: m.title, meta: heading(), color: m.color, image: m.image, url: m.url, channelId: m.channelId })"
          (keydown.enter)="player.open({ title: m.title, meta: heading(), color: m.color, image: m.image, url: m.url, channelId: m.channelId })">
          <div class="thumb" [style.background]="background(m)"></div>
          <strong>{{ tr(m.title) }}</strong>
          <small>{{ tr(m.sub ?? '') }}</small>
        </article>
      }
    </app-carousel>
  `,
  styles: `
    :host { display: block; --item: calc((100% - 3 * 13px) / 4); }
    .heading {
      display: flex; justify-content: space-between; align-items: baseline;
      margin: 0 var(--gutter) 16px;
    }
    h2 { margin: 0; }
    a { color: #bbb; text-decoration: none; }
    article { cursor: pointer; }
    .thumb { aspect-ratio: 16 / 9; }
    strong, small { display: block; margin-top: .4rem; }
    small { color: #999; }
    @media (max-width: 800px) { :host { --item: 70%; } }
  `,
})
export class MatchRowComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  schedule = input(true);
  heading = input.required<string>();
  items = input.required<Tile[]>();
  background = background;
  player = inject(PlayerService);
}
