import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, computed, signal, inject } from '@angular/core';
import { Program } from '../player/player.service';
import { ProgramGridComponent } from '../shared/program-grid.component';
import { ChannelService } from '../admin/channels/channel.service';
import { ScheduleService } from '../admin/schedule/schedule.service';

// Bỏ dấu để gõ "bat pho" vẫn ra "Bát phở".
function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
}

// Vài chương trình giới thiệu, ngoài lịch phát sóng.
const PROGRAMS: (Program & { date?: string; time?: string })[] = [
  { title: 'content.dutchGp', meta: 'K+SPORT1 · Formula 1', color: '#a34a00' },
  { title: 'UFC 319 · Du Plessis – Chimaev', meta: 'K+SPORT2 · UFC', color: '#444444' },
  { title: 'LIV Golf Michigan Team Championship', meta: 'K+SPORT2 · Golf', color: '#0f5132' },
  { title: 'content.phoHanoi', meta: 'K+CINE · content.documentary', color: '#8a3b12' },
  { title: 'The Last of Us · content.season2', meta: 'HBO GO · content.series', color: '#1f4d3a' },
];

@Component({
  selector: 'app-search',
  imports: [ProgramGridComponent, BackLinkComponent, IconComponent],
  template: `
    <app-back-link />
    <h1>{{ t('search.title') }}</h1>
    <label class="box">
      <app-icon name="search" [size]="18" />
      <input #box type="search" [placeholder]="t('search.placeholder')" [attr.aria-label]="t('search.label')"
        (input)="query.set(box.value)" />
    </label>
    @if (results().length) {
      <app-program-grid [programs]="results()" />
    } @else {
      <p class="empty">{{ t('search.empty') }}</p>
    }
  `,
  styles: `
    :host { display: block; padding: 40px var(--gutter) 48px; }
    h1 { margin: 0 0 28px; }
    .box {
      display: flex; align-items: center; gap: 16px; max-width: 750px; margin-bottom: 35px; padding: 0 18px;
      background: #222; border: 1px solid #444; border-radius: 4px;
    }
    .box:focus-within { border-color: var(--accent); }
    input { flex: 1; min-width: 0; height: 52px; border: 0; outline: 0; background: none; color: inherit; font: inherit; }
    .empty { color: #aaa; }
  `,
})
export class SearchComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  query = signal('');
  private schedule = inject(ScheduleService);
  private channels = inject(ChannelService);
  /** Các sự kiện trong lịch phát sóng. */
  private events = computed(() => {
    const names = new Map(this.channels.items().filter((c) => c.visible).map((c) => [c.id, c.name]));
    return this.schedule.items()
      .filter((e) => (!e.status || e.status === 'published') && names.has(e.channelId))
      .map((e) => ({
        title: e.title, meta: names.get(e.channelId)!, color: e.color, image: e.image,
        target: { type: 'event' as const, targetId: e.id }, date: e.date, time: e.start,
      }));
  });
  results = computed(() => {
    const term = normalize(this.query().trim());
    return [...this.events(), ...PROGRAMS].filter((p) => normalize(this.tr(p.title) + ' ' + this.tr(p.meta)).includes(term)).map((p) =>
      p.date ? { ...p, badge: this.i18n.date(p.date, { day: '2-digit', month: '2-digit', timeZone: 'UTC' }) + ' · ' + p.time } : p,
    );
  });
}
