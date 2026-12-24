import { I18nService } from '../i18n/i18n.service';
import { Component, input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarouselComponent } from './carousel.component';
import { Tile, background } from './tile';

@Component({
  selector: 'app-category-row',
  imports: [CarouselComponent, RouterLink],
  template: `
    @if (heading()) { <h2>{{ tr(heading()) }}</h2> }
    <app-carousel [label]="tr(heading()) || t('carousel.categories')">
      @for (c of items(); track c.title) {
        <a [routerLink]="i18n.link('tv')" [attr.aria-label]="tr(c.title)" [style.background]="background(c)">
          @if (!c.image) {
            <span>{{ tr(c.title) }}</span>
          }
        </a>
      }
    </app-carousel>
  `,
  styles: `
    :host { display: block; --item: calc((100% - 4 * 13px) / 5); }
    h2 { margin: 0 var(--gutter) 16px; }
    a {
      display: grid; place-items: center; aspect-ratio: 16 / 9; padding: .5rem; text-align: center;
      color: #fff; text-decoration: none; text-transform: uppercase;
      font: italic 800 clamp(1rem, 2.1vw, 2.1rem) / 1.3 system-ui, sans-serif;
    }
    @media (max-width: 800px) { :host { --item: 44%; } }
  `,
})
export class CategoryRowComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  heading = input('');
  items = input.required<Tile[]>();
  background = background;
}
