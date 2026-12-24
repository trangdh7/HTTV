import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from './icon.component';
import { Component, inject, input } from '@angular/core';
import { background } from '../home/tile';
import { PlayerService, Program } from '../player/player.service';

@Component({
  selector: 'app-program-grid',
  imports: [IconComponent],
  template: `
    @for (p of programs(); track p.title) {
      <article>
        <button type="button" class="open" (click)="player.open(p)">
          <span class="thumb" [style.background]="background(p)">
            @if (p.badge) {
              <span class="badge">{{ tr(p.badge) }}</span>
            }
          </span>
          <strong>{{ tr(p.title) }}</strong>
          <small>{{ tr(p.meta) }}</small>
        </button>
        <button type="button" class="add" [class.added]="player.saved().has(p.title)"
          [attr.aria-pressed]="player.saved().has(p.title)" [attr.aria-label]="t('grid.save', { title: tr(p.title) })"
          (click)="player.toggle(p)">
          <app-icon [name]="player.saved().has(p.title) ? 'check' : 'plus'" />
        </button>
      </article>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    article { position: relative; align-self: start; }
    button { border: 0; background: none; color: inherit; padding: 0; }
    .open { display: block; width: 100%; text-align: left; }
    .thumb { display: block; position: relative; aspect-ratio: 16 / 9; border-radius: 4px; }
    .badge {
      position: absolute; left: 8px; bottom: 8px; padding: 2px 8px; border-radius: 3px;
      background: rgb(0 0 0 / .7); font-size: .75rem; font-weight: 700;
    }
    strong, small { display: block; margin-top: .4rem; }
    small { color: #999; }
    .add {
      position: absolute; top: 8px; right: 8px; display: grid; place-items: center;
      width: 28px; height: 28px; border: 1px solid #aaa; border-radius: 50%; background: rgb(0 0 0 / .55);
    }
    .added { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
    @media (max-width: 900px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `,
})
export class ProgramGridComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  programs = input.required<Program[]>();
  player = inject(PlayerService);
  background = background;
}
