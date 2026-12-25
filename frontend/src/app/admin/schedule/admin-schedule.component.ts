import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import type { Key } from '../../i18n/types';
import { PlayerService } from '../../player/player.service';
import { IconComponent } from '../../shared/icon.component';
import { ChannelLogoComponent } from '../channels/channel-logo.component';
import { ChannelService } from '../channels/channel.service';
import { ContentService } from '../content.service';
import { EventFormModalComponent } from './form-modal/event-form-modal.component';
import { eventUrl } from './on-air';
import { EventStatus, ScheduleEvent, addDays, nextDay, status, today } from './schedule.data';
import { ScheduleService } from './schedule.service';

const STATUS: Record<EventStatus, Key> = {
  ended: 'admin.ended',
  live: 'admin.live',
  upcoming: 'admin.upcoming',
};

@Component({
  selector: 'app-admin-schedule',
  imports: [IconComponent, ChannelLogoComponent, EventFormModalComponent],
  templateUrl: './admin-schedule.component.html',
  styleUrls: ['./admin-schedule.component.scss', './timeline.scss'],
  host: {
    '(document:click)': 'menu.set(undefined)',
    '(document:keydown.escape)': 'menu.set(undefined)',
    '(window:scroll)': 'menu.set(undefined)',
  },
})
export class AdminScheduleComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  channels = inject(ChannelService);
  private schedule = inject(ScheduleService);
  private player = inject(PlayerService);
  private content = inject(ContentService);

  statusLabel = STATUS;
  nextDay = nextDay;

  /** Cập nhật mỗi 30 giây để trạng thái tự đổi. */
  now = signal(Date.now());
  today = computed(() => today(this.now()));
  selected = signal(today());
  channelId = signal(0);

  private filtered = computed(() =>
    this.schedule.items().filter((e) => !this.channelId() || e.channelId === this.channelId()),
  );

  /** Bảy ngày, từ Thứ Hai đến Chủ nhật, của tuần đang chọn. */
  week = computed(() => {
    const monday = addDays(this.selected(), -((new Date(this.selected()).getUTCDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(monday, i);
      const count = this.filtered().filter((e) => e.date === date).length;
      return { date, day: Number(date.slice(8)), dots: Array.from({ length: Math.min(count, 3) }) };
    });
  });

  events = computed(() =>
    this.filtered()
      .filter((e) => e.date === this.selected())
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((event) => {
        const teams = event.title.split(' – ');
        return {
          event,
          status: status(event, this.now()),
          hasSource: !!eventUrl(event, this.content.items()),
          channel: this.channels.items().find((c) => c.id === event.channelId),
          /** Chưa có ảnh mà tên dạng 'A – B' thì vẽ hai chữ viết tắt. */
          teams: teams.length === 2 ? teams.map((name) => name.slice(0, 3).toUpperCase()) : undefined,
        };
      }),
  );

  /** undefined: đóng; null: thêm mới; còn lại: đang sửa sự kiện đó. */
  editing = signal<ScheduleEvent | null | undefined>(undefined);
  menu = signal<{ event: ScheduleEvent; top: number; right: number } | undefined>(undefined);

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  format(date: string, options: Intl.DateTimeFormatOptions) {
    return this.i18n.date(date, { ...options, timeZone: 'UTC' });
  }

  month() {
    return this.t('admin.month', {
      month: this.format(this.selected(), { month: this.i18n.lang() === 'vi' ? 'numeric' : 'long' }),
      year: this.selected().slice(0, 4),
    });
  }

  /** 'dd/MM'. Định dạng kèm năm rồi cắt, vì tiếng Việt không kèm năm sẽ ra 'dd-MM'. */
  dayMonth() {
    return this.format(this.selected(), { day: '2-digit', month: '2-digit', year: 'numeric' }).slice(0, 5);
  }

  shiftWeek(by: number) {
    this.selected.set(addDays(this.selected(), by * 7));
  }

  openMenu(click: MouseEvent, event: ScheduleEvent) {
    click.stopPropagation();
    if (this.menu()?.event.id === event.id) return this.menu.set(undefined);
    const box = (click.currentTarget as HTMLElement).getBoundingClientRect();
    // Gần đáy màn hình thì mở lên trên.
    const top = box.bottom + 100 > window.innerHeight ? box.top - 100 : box.bottom + 4;
    this.menu.set({ event, top, right: document.documentElement.clientWidth - box.right });
  }

  watch(event: ScheduleEvent) {
    this.player.open({ title: event.title, meta: this.tr(event.note), color: event.color, url: eventUrl(event, this.content.items()) });
  }

  remove(event: ScheduleEvent) {
    if (confirm(this.t('admin.confirmDeleteEvent', { name: event.title }))) this.schedule.remove(event.id);
  }

  /** Đóng khung sửa; nếu vừa lưu thì chuyển tới ngày của sự kiện đó. */
  closed(date: string | undefined) {
    this.editing.set(undefined);
    if (date) this.selected.set(date);
  }
}
