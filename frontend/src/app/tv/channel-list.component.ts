import { I18nService } from '../i18n/i18n.service';
import { Component, inject, input } from '@angular/core';
import { PlayerService } from '../player/player.service';

export interface Channel {
  name: string;
  /** Màu nhãn K+; bỏ trống thì chỉ hiện tên kênh. */
  color?: string;
  now: string;
}

@Component({
  selector: 'app-channel-list',
  template: `
    @for (c of channels(); track c.name) {
      <button type="button" (click)="play(c)">
        <div class="card-logo">
          @if (c.color) {
            <span class="k">K<i>+</i></span><span class="tag" [style.background]="c.color">{{ c.name }}</span>
          } @else {
            <span class="plain">{{ c.name }}</span>
          }
        </div>
        <p [title]="tr(c.now)">{{ tr(c.now) }}</p>
      </button>
    }
  `,
  styles: `
    button { padding: 0; border: 0; background: none; color: inherit; text-align: left; min-width: 0; }
    :host { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 14px; }
    .card-logo { width: 100%;
      display: flex; justify-content: center; align-items: center; aspect-ratio: 16 / 9;
      border-radius: 4px; background: linear-gradient(135deg, #2a2a2a, #181818);
      font: 900 clamp(.9rem, 1.3vw, 1.4rem) / 1.6 Arial, sans-serif;
    }
    .k { padding: 0 .2em; background: linear-gradient(90deg, #000 60%, #d71920 60%); }
    i { font-style: normal; }
    .tag { padding: 0 .25em; }
    .plain { font-size: 1.6em; }
    p { margin: .5rem 0 0; font-size: .9rem; font-weight: 600; color: #ddd; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    @media (max-width: 1100px) { :host { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 600px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `,
})
export class ChannelListComponent {
  protected i18n = inject(I18nService);
  tr = this.i18n.tr;
  channels = input.required<Channel[]>();
  private player = inject(PlayerService);

  play(c: Channel) {
    const meta = c.color ? 'K+' + c.name : c.name;
    this.player.open({ title: c.now, meta, color: c.color ?? '#1f4d3a' });
  }
}
