import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { onAir } from '../admin/schedule/on-air';
import { ScheduleService } from '../admin/schedule/schedule.service';
import { background } from '../home/tile';
import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { PlayerScreenComponent } from './player-screen.component';
import { PlayerService } from './player.service';

@Component({
  selector: 'app-player-dialog',
  imports: [IconComponent, PlayerScreenComponent],
  templateUrl: './player-dialog.component.html',
  styleUrl: './player-dialog.component.scss',
})
export class PlayerDialogComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  player = inject(PlayerService);
  background = background;
  private schedule = inject(ScheduleService);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private now = signal(Date.now());
  airing = computed(() => {
    const id = this.player.current()?.channelId;
    return id ? onAir(this.schedule.items(), id, this.now()) : undefined;
  });

  others = computed(() => this.player.suggestions.filter((p) => p.title !== this.player.current()?.title).slice(0, 4));

  constructor() {
    effect((onCleanup) => {
      if (!this.player.current()?.channelId) return;
      this.now.set(Date.now());
      const timer = setInterval(() => this.now.set(Date.now()), 30_000);
      onCleanup(() => clearInterval(timer));
    });
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (!this.player.current()) dialog.close();
      else if (!dialog.open) dialog.showModal();
    });
  }
}
