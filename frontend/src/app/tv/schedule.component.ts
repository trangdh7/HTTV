import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { PlayerService } from '../player/player.service';

export interface MatchDay {
  /** Dạng yyyy-mm-dd. */
  date: string;
  matches: { time: string; title: string; channel: string }[];
}

@Component({
  selector: 'app-schedule',
  imports: [IconComponent],
  template: `
    <div class="tabs">
      @for (d of days(); track d.date; let i = $index) {
        <button type="button" [class.active]="i === selected()" [attr.aria-pressed]="i === selected()" (click)="selected.set(i)">
          {{ dayLabel(d.date) }}
        </button>
      }
    </div>
    <ul>
      @for (m of day().matches; track m.title) {
        <li>
          <time>{{ m.time }}</time>
          <strong>{{ tr(m.title) }}</strong>
          <span class="channel">{{ m.channel }}</span>
          <button type="button" class="play" [attr.aria-label]="t('schedule.watch', { title: m.title })" (click)="play(m)"><app-icon name="play" /></button>
          <button type="button" class="add" [class.added]="player.saved().has(m.title)"
            [attr.aria-pressed]="player.saved().has(m.title)" [attr.aria-label]="t('grid.save', { title: m.title })"
            (click)="player.toggle(program(m))"><app-icon [name]="player.saved().has(m.title) ? 'check' : 'plus'" /></button>
        </li>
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
  days = input.required<MatchDay[]>();
  selected = signal(0);
  day = computed(() => this.days()[this.selected()]);
  player = inject(PlayerService);

  dayLabel(date: string) {
    return this.i18n.date(date, { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  }

  program(m: MatchDay['matches'][number]) {
    return { title: m.title, meta: m.channel + ' · content.epl', color: '#1d4e7a' };
  }

  play(m: MatchDay['matches'][number]) {
    this.player.open(this.program(m));
  }
}
