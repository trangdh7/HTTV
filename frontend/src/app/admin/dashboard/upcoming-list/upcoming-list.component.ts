import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { background } from '../../../home/tile';
import { I18nService } from '../../../i18n/i18n.service';
import { PlayerService } from '../../../player/player.service';
import { IconComponent } from '../../../shared/icon.component';
import { Upcoming } from '../dashboard.data';

@Component({
  selector: 'app-upcoming-list',
  imports: [RouterLink, IconComponent],
  templateUrl: './upcoming-list.component.html',
  styleUrl: './upcoming-list.component.scss',
})
export class UpcomingListComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  private player = inject(PlayerService);
  background = background;
  items = input.required<Upcoming[]>();

  open({ title, channel, color, image }: Upcoming) {
    this.player.open({ title, meta: channel, color, image });
  }
}
