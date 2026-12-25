import { Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ChannelLogoComponent } from '../admin/channels/channel-logo.component';
import { ChannelService } from '../admin/channels/channel.service';
import { ContentService } from '../admin/content.service';
import { parseMediaLink } from '../admin/quick-add/media-link';
import { eventUrl, onAir, startsAt } from '../admin/schedule/on-air';
import { ScheduleEvent, addDays, status, today } from '../admin/schedule/schedule.data';
import { ScheduleService } from '../admin/schedule/schedule.service';
import { I18nService } from '../i18n/i18n.service';
import { PlayerScreenComponent } from '../player/player-screen.component';
import { PlayerService, Program } from '../player/player.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-channel-watch',
  imports: [BackLinkComponent, ChannelLogoComponent, IconComponent, PlayerScreenComponent, RouterLink],
  templateUrl: './channel-watch.component.html',
  styleUrl: './channel-watch.component.scss',
})
export class ChannelWatchComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  player = inject(PlayerService);
  private service = inject(ChannelService);
  private schedule = inject(ScheduleService);
  private content = inject(ContentService);
  private route = inject(ActivatedRoute);
  private params = toSignal(this.route.paramMap, { requireSync: true });
  private query = toSignal(this.route.queryParamMap, { requireSync: true });

  private now = signal(Date.now());
  private id = computed(() => Number(this.params().get('id')));
  channels = computed(() => this.service.items().filter((c) => c.visible));
  channel = computed(() => this.channels().find((c) => c.id === this.id()));
  program = computed<Program | undefined>(() => {
    const c = this.channel();
    return c && { title: c.name, meta: '', color: c.color, channelId: c.id };
  });

  private published = computed(() => this.schedule.items().filter((e) => !e.status || e.status === 'published'));
  /** Sự kiện chọn từ đường dẫn (?event=). */
  private picked = computed(() => {
    const id = Number(this.query().get('event'));
    return this.published().find((e) => e.id === id && e.channelId === this.id());
  });
  /** Chỉ xem lại được chương trình đã phát xong và có nguồn. */
  replay = computed(() => {
    const e = this.picked();
    return e && status(e, this.now()) === 'ended' && this.hasSource(e) ? e : undefined;
  });
  airing = computed(() => onAir(this.schedule.items(), this.id(), this.now()));
  shown = computed(() => this.replay() ?? this.airing());
  fromStart = linkedSignal({ source: () => `${this.id()}:${this.shown()?.id}`, computation: () => false });
  /** Luồng HLS trực tiếp không tua về đầu được. */
  canRestart = computed(() => {
    const event = this.airing();
    const url = event && eventUrl(event, this.content.items());
    return !this.replay() && !!url && parseMediaLink(url)?.source !== 'HLS';
  });

  today = computed(() => today(this.now()));
  date = linkedSignal({
    source: () => `${this.id()}:${this.picked()?.id ?? ''}`,
    computation: () => this.picked()?.date ?? today(),
  });
  dayLabel = computed(() => {
    const date = this.date();
    const text = this.i18n.date(date, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).slice(0, 5);
    return date === this.today()
      ? this.t('channels.today', { date: text })
      : `${this.i18n.date(date, { weekday: 'long', timeZone: 'UTC' })}, ${text}`;
  });
  events = computed(() => {
    const date = this.date();
    const live = this.airing();
    return this.published()
      // Chương trình bắt đầu từ hôm qua mà còn đang phát cũng hiện ở hôm nay.
      .filter((e) => e.channelId === this.id() && (e.date === date || (date === this.today() && e.id === live?.id)))
      .sort((a, b) => startsAt(a) - startsAt(b))
      .map((event) => ({ event, status: status(event, this.now()), replayable: this.hasSource(event) }));
  });
  /** Chương trình đang chiếu trên từng kênh, cho hàng chuyển kênh. */
  others = computed(() => this.channels().map((c) => ({ channel: c, event: onAir(this.schedule.items(), c.id, this.now()) })));
  copied = signal(false);

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private hasSource(event: ScheduleEvent) {
    return !!eventUrl(event, this.content.items());
  }

  shift(days: number) {
    this.date.set(addDays(this.date(), days));
  }

  openPicker(input: HTMLInputElement) {
    input.showPicker();
  }

  eventProgram(e: ScheduleEvent): Program {
    return { title: e.title, meta: this.channel()?.name ?? '', color: e.color, image: e.image, target: { type: 'event', targetId: e.id } };
  }

  async share(title: string) {
    const url = location.href;
    if (navigator.share) {
      // Người dùng đóng hộp chia sẻ thì thôi.
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2000);
  }
}
