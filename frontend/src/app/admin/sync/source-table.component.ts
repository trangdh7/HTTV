import { DatePipe } from '@angular/common';
import { Component, inject, output, signal } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { CategoryService } from '../categories/category.service';
import { SyncService, SyncSource } from './sync.service';

@Component({
  selector: 'app-source-table',
  imports: [IconComponent, DatePipe],
  templateUrl: './source-table.component.html',
  styleUrl: './source-table.component.scss',
  host: { '(document:click)': 'menu.set(null)', '(document:keydown.escape)': 'menu.set(null)' },
})
export class SourceTableComponent {
  service = inject(SyncService);
  catalog = inject(CategoryService);
  private i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  edit = output<SyncSource>();
  menu = signal<number | null>(null);

  toggle(item: SyncSource) {
    if (!item.address) this.edit.emit(item);
    else this.service.upsert({ ...item, automatic: !item.automatic });
  }

  remove(item: SyncSource) {
    if (confirm(this.t('admin.deleteSource', { name: this.tr(item.name) }))) this.service.remove(item.id);
  }
}
