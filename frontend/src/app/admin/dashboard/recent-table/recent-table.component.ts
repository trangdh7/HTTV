import { CategoryService } from '../../categories/category.service';
import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { background } from '../../../home/tile';
import { I18nService } from '../../../i18n/i18n.service';
import type { Key } from '../../../i18n/types';
import { IconComponent } from '../../../shared/icon.component';
import { Content } from '../dashboard.data';

const STATUS: Record<Content['status'], Key> = {
  live: 'admin.live',
  scheduled: 'admin.scheduled',
  published: 'admin.published',
  draft: 'admin.draft',
};

@Component({
  selector: 'app-recent-table',
  imports: [RouterLink, IconComponent],
  templateUrl: './recent-table.component.html',
  styleUrl: './recent-table.component.scss',
})
export class RecentTableComponent {
  catalog = inject(CategoryService);
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  background = background;
  status = STATUS;
  items = input.required<Content[]>();
}
