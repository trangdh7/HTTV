import { Component, computed, input } from '@angular/core';

/** Ô logo của kênh: ảnh đã tải lên, chưa có thì vẽ nhãn theo tên. */
@Component({
  selector: 'app-channel-logo',
  template: `
    @if (logo()) {
      <img [src]="logo()" alt="" />
    } @else if (tag()) {
      <span class="k">K<i>+</i></span><span class="tag" [style.background]="color()">{{ tag() }}</span>
    } @else if (name()) {
      <span class="tag" [style.background]="color()">{{ name() }}</span>
    }
  `,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: flex; justify-content: center; align-items: center; flex: none; overflow: hidden;
      width: 92px; height: 50px; background: #0f1013; border: 1px solid var(--admin-line); border-radius: 6px;
      font: 900 .68rem / 2 Arial, sans-serif;
    }
    :host(.large) { width: 132px; height: 76px; font-size: .9rem; }
    img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .k { padding: 0 .2em; background: linear-gradient(90deg, #000 60%, #d71920 60%); font-size: 1.3em; line-height: 1.55; }
    i { font-style: normal; }
    .tag { padding: 0 .35em; }
  `,
})
export class ChannelLogoComponent {
  name = input.required<string>();
  color = input.required<string>();
  logo = input<string>();
  // 'K+ Sport 1' thành 'SPORT1'. Kênh ngoài K+ thì không có logo K+.
  tag = computed(() => (/^k\+/i.test(this.name()) ? this.name().slice(2).replace(/\s/g, '').toUpperCase() : ''));
}
