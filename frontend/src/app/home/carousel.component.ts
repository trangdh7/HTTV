import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { Component, effect, ElementRef, input, viewChild, inject } from '@angular/core';

/** Hàng cuộn ngang có nút mũi tên. Đặt độ rộng mỗi mục qua biến CSS --item. */
@Component({
  selector: 'app-carousel',
  imports: [IconComponent],
  template: `
    <div class="track" #track (scroll)="atStart = track.scrollLeft < 5">
      <ng-content />
    </div>
    @if (!atStart) {
      <button type="button" class="prev" [attr.aria-label]="t('carousel.prev', { label: label() })" (click)="scroll(-1)"><app-icon name="chevron-left" [size]="20" /></button>
    }
    <button type="button" class="next" [attr.aria-label]="t('carousel.next', { label: label() })" (click)="scroll(1)"><app-icon name="chevron-right" [size]="20" /></button>
  `,
  styles: `
    :host { display: block; position: relative; }
    .track {
      display: grid; grid-auto-flow: column; grid-auto-columns: var(--item); gap: 13px;
      padding: 0 var(--gutter); scroll-padding: 0 var(--gutter);
      overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;
    }
    .track ::ng-deep > * { scroll-snap-align: start; }
    button {
      position: absolute; top: 50%; transform: translateY(-50%);
      width: 26px; height: 44px; padding: 0; border: 0;
      background: rgb(0 0 0 / .65); color: #fff; display: grid; place-items: center;
    }
    .prev { left: 0; }
    .next { right: 0; }
  `,
})
export class CarouselComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  label = input('');
  seconds = input(0);
  atStart = true;

  constructor() {
    effect(cleanup => {
      const seconds = this.seconds();
      if (!seconds) return;
      const timer = setInterval(() => {
        const el = this.track().nativeElement;
        if (document.hidden || el.matches(':hover, :focus-within') || el.scrollWidth <= el.clientWidth) return;
        const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
        el.scrollTo({ left: end ? 0 : el.scrollLeft + el.children[0].clientWidth + 13, behavior: 'smooth' });
      }, seconds * 1000);
      cleanup(() => clearInterval(timer));
    });
  }
  private track = viewChild.required<ElementRef<HTMLElement>>('track');

  scroll(direction: 1 | -1) {
    const el = this.track().nativeElement;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: 'smooth' });
  }
}
