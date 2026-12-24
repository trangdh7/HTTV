import { Component, computed, inject } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { ContentService } from '../content.service';
import { LiveCardComponent } from './live-card/live-card.component';
import { RecentTableComponent } from './recent-table/recent-table.component';
import { UpcomingListComponent } from './upcoming-list/upcoming-list.component';
import { LIVE, UPCOMING } from './dashboard.data';

@Component({
  selector: 'app-admin-dashboard',
  imports: [IconComponent, LiveCardComponent, UpcomingListComponent, RecentTableComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
})
export class AdminDashboardComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  live = LIVE;
  upcoming = UPCOMING;
  private content = inject(ContentService);
  recent = computed(() => this.content.items().slice(0, 4));
  today = new Date().toISOString();
}
