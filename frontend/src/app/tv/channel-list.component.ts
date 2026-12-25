import { I18nService } from '../i18n/i18n.service';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ChannelLogoComponent } from '../admin/channels/channel-logo.component';
import { ChannelService } from '../admin/channels/channel.service';
import { onAir } from '../admin/schedule/on-air';
import { ScheduleService } from '../admin/schedule/schedule.service';
import { PlayerService } from '../player/player.service';

/** Các kênh đang hiển thị, kèm chương trình đang phát theo lịch. */
@Component({
  selector: 'app-channel-list',
  imports: [ChannelLogoComponent],
  template: `
    @for (c of channels(); track c.id) {
      <button type="button" (click)="play(c)">
        <div class="card-logo"><app-channel-logo [name]="c.name" [color]="c.color" [logo]="c.logo" /></div>
        <strong>{{ c.name }}</strong>
        <p [title]="c.now">{{ c.now }}</p>
      </button>
    } @empty {
      <p>{{ t('channels.empty') }}</p>
    }
  `,
  styles: `
    button { padding: 0; border: 0; background: none; color: inherit; text-align: left; min-width: 0; }
    :host { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 14px; }
    .card-logo { display: flex; justify-content: center; align-items: center; aspect-ratio: 16 / 9;
      border-radius: 4px; background: linear-gradient(135deg, #2a2a2a, #181818); }
    strong { display: block; margin-top: .5rem; font-size: .9rem; }
    p { margin: .2rem 0 0; font-size: .8rem; color: #aaa; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    @media (max-width: 1100px) { :host { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 600px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `,
})
export class ChannelListComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  private service = inject(ChannelService);
  private schedule = inject(ScheduleService);
  private player = inject(PlayerService);
  private now = signal(Date.now());

  channels = computed(() => this.service.items().filter(c => c.visible).map(c => {
    const event = onAir(this.schedule.items(), c.id, this.now());
    return { ...c, now: event ? this.tr(event.title) : this.t('channels.noSchedule') };
  }));

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  play(c: { id: number; name: string; category: string; color: string }) {
    this.player.open({ title: c.name, meta: '', color: c.color, channelId: c.id });
  }
}
