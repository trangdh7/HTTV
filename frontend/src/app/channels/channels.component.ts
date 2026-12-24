import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, inject } from '@angular/core';
import { Program } from '../player/player.service';
import { ProgramGridComponent } from '../shared/program-grid.component';
import { ChannelListComponent } from '../tv/channel-list.component';
import { CHANNELS } from './channels.data';

@Component({
  selector: 'app-channels',
  imports: [ChannelListComponent, ProgramGridComponent, BackLinkComponent],
  template: `
    <app-back-link />
    <h1>{{ t('nav.channels') }}</h1>
    <app-channel-list [channels]="channels" />
    <h2>{{ t('channels.highlights') }}</h2>
    <app-program-grid [programs]="highlights" />
  `,
  styles: `
    :host { display: block; padding: 40px var(--gutter) 48px; }
    h1 { margin: 0 0 28px; }
    h2 { margin: 32px 0 20px; }
  `,
})
export class ChannelsComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  channels = CHANNELS;

  highlights: Program[] = [
    { title: 'content.dutchGp', meta: 'K+SPORT1 · Formula 1', color: '#a34a00' },
    { title: 'UFC 319 · Du Plessis – Chimaev', meta: 'K+SPORT2 · UFC', color: '#444444' },
    { title: 'LIV Golf Michigan Team Championship', meta: 'K+SPORT2 · Golf', color: '#0f5132' },
    { title: 'Man City – Liverpool', meta: 'K+SPORT1 · content.epl', color: '#7a0c14' },
  ];
}
