import { I18nService } from '../i18n/i18n.service';
import { Component, inject, input } from '@angular/core';
import { PlayerService } from '../player/player.service';
import { CarouselComponent } from './carousel.component';
import { Tile, background } from './tile';

@Component({
  selector: 'app-banner-row',
  imports: [CarouselComponent],
  template: `
    <app-carousel [seconds]="seconds()" [label]="t('carousel.banner')">
      @for (b of items(); track $index) {
        <article [attr.aria-label]="tr(b.title)" tabindex="0" role="button" [style.background]="background(b)"
          (click)="player.open({ title: b.title, meta: 'K+', color: b.color, image: b.image, url: b.url })"
          (keydown.enter)="player.open({ title: b.title, meta: 'K+', color: b.color, image: b.image, url: b.url })">
          @if (!b.image) {
            <h2>{{ tr(b.title) }}</h2>
            <p>{{ tr(b.sub ?? '') }}</p>
          }
        </article>
      }
    </app-carousel>
  `,
  styles: `
    :host { display: block; --item: calc((100% - 13px) / 2); }
    article {
      display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
      cursor: pointer; aspect-ratio: 16 / 9; padding: 1rem; box-sizing: border-box; text-align: center;
    }
    h2 { margin: 0; font-size: clamp(1.2rem, 2.4vw, 2.4rem); text-transform: uppercase; }
    p { margin: .5rem 0 0; }
    @media (max-width: 800px) { :host { --item: 90%; } }
  `,
})
export class BannerRowComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  seconds = input(0);
  items = input.required<Tile[]>();
  background = background;
  player = inject(PlayerService);
}
