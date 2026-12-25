import { I18nService } from '../i18n/i18n.service';
import { BackLinkComponent } from '../shared/back-link.component';
import { Component, inject } from '@angular/core';
import { ChannelListComponent } from './channel-list.component';
import { ScheduleComponent } from './schedule.component';

@Component({
  selector: 'app-tv',
  imports: [ScheduleComponent, ChannelListComponent, BackLinkComponent],
  template: `
    <app-back-link />
    <h1>{{ t('nav.tv') }}</h1>
    <div class="heading">
      <h2>{{ t('tv.fixtures') }}</h2>
      <small>{{ t('tv.round') }}</small>
    </div>
    <app-schedule />
    <h2>{{ t('nav.channels') }}</h2>
    <app-channel-list />
  `,
  styles: `
    :host { display: block; padding: 40px var(--gutter) 48px; }
    h1 { margin: 0 0 28px; }
    h2 { margin: 32px 0 20px; }
    .heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0 1rem; }
    .heading h2 { margin: 0 0 16px; }
    small { color: #aaa; }
  `,
})
export class TvComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
}
