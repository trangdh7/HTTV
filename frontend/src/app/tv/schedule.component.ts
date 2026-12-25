import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ChannelService } from '../admin/channels/channel.service';
import { endsAt, startsAt } from '../admin/schedule/on-air';
import { ScheduleEvent, today } from '../admin/schedule/schedule.data';
import { ScheduleService } from '../admin/schedule/schedule.service';
import { I18nService } from '../i18n/i18n.service';
import { PlayerService, Program } from '../player/player.service';
import { IconComponent } from '../shared/icon.component';

/** Lịch phát sóng từ hôm nay trở đi của các kênh đang hiển thị. */
@Component({
  selector: 'app-schedule',
  imports: [IconComponent],
  template: `
    <div class="tabs">
      @for (d of days(); track d.date) {
        <button type="button" [class.active]="d.date === selected()" [attr.aria-pressed]="d.date === selected()" (click)="selected.set(d.date)">
          {{ dayLabel(d.date) }}
        </button>
      }
    </div>
    <ul>
      @for (m of matches(); track m.event.id) {
        <li>
          <time>{{ m.event.start }}</time>
          <strong>{{ tr(m.event.title) }}</strong>
          <span class="channel">{{ m.channel }}</span>
          <button type="button" class="play" [attr.aria-label]="t('schedule.watch', { title: tr(m.event.title) })" (click)="play(m.event)"><app-icon name="play" /></button>
          <button type="button" class="add" [class.added]="player.saved().has(m.event.title)"
            [attr.aria-pressed]="player.saved().has(m.event.title)" [attr.aria-label]="t('grid.save', { title: tr(m.event.title) })"
            (click)="player.toggle(program(m.event, m.channel))"><app-icon [name]="player.saved().has(m.event.title) ? 'check' : 'plus'" /></button>
        </li>
      } @empty {
        <li class="empty">{{ t('tv.empty') }}</li>
      }
    </ul>
  `,
  styles: `
    button { background: none; border: 0; color: inherit; }
    .tabs { display: flex; gap: 20px; overflow-x: auto; border-bottom: 1px solid #333; }
    .tabs button { padding: .9rem .15rem; color: #aaa; font-weight: 600; white-space: nowrap; border-bottom: 2px solid transparent; }
    .tabs .active { color: var(--accent); border-color: var(--accent); }
    ul { list-style: none; margin: 0; padding: 0; }
    li {
      display: grid; grid-template-columns: 183px 1fr 290px auto auto; align-items: center; gap: 0 12px;
      min-height: 54px; padding: 0 10px; border-bottom: 1px solid #252525;
    }
    time { color: var(--accent-text); font-size: .8rem; font-weight: 700; }
    .channel { font-size: .75rem; font-weight: 900; }
    .add { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid #777; border-radius: 50%; }
    .add.added { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
    li.empty { display: flex; color: #aaa; }
    @media (max-width: 800px) {
      li { grid-template-columns: 48px 1fr auto auto; padding-block: 8px; }
      time { grid-row: span 2; }
      .channel { grid-column: 2; grid-row: 2; color: #999; }
      .play { grid-column: 3; grid-row: 1 / span 2; }
      .add { grid-column: 4; grid-row: 1 / span 2; }
    }
  `,
})
export class ScheduleComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  player = inject(PlayerService);
  private schedule = inject(ScheduleService);
  private channels = inject(ChannelService);
  private router = inject(Router);
  private now = signal(Date.now());

  /** Sự kiện đã đăng, từ hôm nay trở đi (kể cả cái từ hôm qua còn đang phát). */
  private upcoming = computed(() => {
    const names = new Map(this.channels.items().filter((c) => c.visible).map((c) => [c.id, c.name]));
    return this.schedule.items()
      .filter((e) => (!e.status || e.status === 'published') && names.has(e.channelId)
        && (e.date >= today(this.now()) || endsAt(e) > this.now()))
      .sort((a, b) => startsAt(a) - startsAt(b))
      .map((event) => ({ event, channel: names.get(event.channelId)! }));
  });
  days = computed(() => [...new Set(this.upcoming().map((m) => m.event.date))].slice(0, 7).map((date) => ({ date })));
  selected = linkedSignal<{ date: string }[], string>({
    source: this.days,
    computation: (days, previous) => days.find((d) => d.date === previous?.value)?.date ?? days[0]?.date ?? '',
  });
  matches = computed(() => this.upcoming().filter((m) => m.event.date === this.selected()));

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  dayLabel(date: string) {
    return this.i18n.date(date, { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  }

  program(e: ScheduleEvent, channel: string): Program {
    return { title: e.title, meta: channel, color: e.color, image: e.image, target: { type: 'event', targetId: e.id } };
  }

  /** Sang trang xem kênh; trận đã phát xong thì xem lại. */
  play(e: ScheduleEvent) {
    const queryParams = endsAt(e) <= Date.now() ? { event: e.id } : {};
    void this.router.navigate([this.i18n.link('channel', e.channelId)], { queryParams });
  }
}
