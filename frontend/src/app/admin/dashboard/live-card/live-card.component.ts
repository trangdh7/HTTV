import { Component, inject, input } from '@angular/core';
import { background } from '../../../home/tile';
import { I18nService } from '../../../i18n/i18n.service';
import { PlayerService } from '../../../player/player.service';
import { IconComponent } from '../../../shared/icon.component';
import { LiveEvent } from '../dashboard.data';

@Component({
  selector: 'app-live-card',
  imports: [IconComponent],
  templateUrl: './live-card.component.html',
  styleUrl: './live-card.component.scss',
})
export class LiveCardComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  private player = inject(PlayerService);
  background = background;
  event = input.required<LiveEvent>();

  watch() {
    const { title, channel, color, image } = this.event();
    this.player.open({ title, meta: channel, color, image });
  }
}
