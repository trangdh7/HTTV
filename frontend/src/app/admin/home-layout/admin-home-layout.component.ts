import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HomeComponent } from '../../home/home.component';
import { Banner, HomeLayoutService, Section } from '../../home/home-layout.service';
import { background } from '../../home/tile';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { LayoutActionsComponent } from './layout-actions.component';
import { LayoutEditorComponent } from './layout-editor.component';

@Component({
  selector: 'app-admin-home-layout',
  imports: [FormsModule, HomeComponent, IconComponent, LayoutActionsComponent, LayoutEditorComponent],
  templateUrl: './admin-home-layout.component.html',
  styleUrl: './admin-home-layout.component.scss',
})
export class AdminHomeLayoutComponent {
  service = inject(HomeLayoutService);
  private i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  draft = structuredClone(this.service.saved());
  previewing = signal(false);
  feedback = '';
  background = background;
  dragIndex?: number;
  icons = { categories: 'layout', live: 'live', category: 'trophy', channels: 'tv', history: 'history' } as const;
  descriptions = {
    categories: 'admin.selectedCategories', live: 'admin.byStatus',
    channels: 'admin.visibleChannels', history: 'admin.viewHistory',
  } as const;

  description(row: Section) {
    if (row.source !== 'category') return this.t(this.descriptions[row.source]);
    return this.t('admin.category') + ' ' + this.service.catalog.label(row.category ?? '').toLowerCase();
  }

  count(row: Section) {
    const key = row.source === 'categories' ? 'admin.tileCount' : row.source === 'channels' ? 'admin.channelCount' : 'admin.videoCount';
    return this.t(key, { n: this.service.tiles(row).length });
  }

  apply({ item, index }: { item: Section | Banner; index: number }) {
    const list = 'source' in item ? this.draft.rows : this.draft.banners;
    list[index < 0 ? list.length : index] = item;
    this.feedback = '';
  }

  move<T>(items: T[], from: number | undefined, to: number) {
    if (from === undefined || from === to) return;
    items.splice(to, 0, items.splice(from, 1)[0]);
    this.feedback = '';
  }

  async save() {
    this.feedback = this.t(await this.service.save(this.draft) ? 'admin.layoutSaved' : 'admin.saveFailed');
  }
}
