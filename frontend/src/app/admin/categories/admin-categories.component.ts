import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { ChannelService } from '../channels/channel.service';
import { ContentService } from '../content.service';
import { AdminPagerComponent } from '../pager/admin-pager.component';
import { Category, CategoryService, Kind, channelId } from './category.service';

const pageSize = 7;

@Component({
  selector: 'app-admin-categories',
  imports: [FormsModule, IconComponent, AdminPagerComponent],
  templateUrl: './admin-categories.component.html',
  styleUrl: './admin-categories.component.scss',
  host: {
    '(document:click)': 'menu.set(null)',
    '(document:keydown.escape)': 'menu.set(null)',
  },
})
export class AdminCategoriesComponent {
  t = inject(I18nService).t;
  catalog = inject(CategoryService);
  private content = inject(ContentService);
  private channels = inject(ChannelService);
  kinds = { video: 'admin.video', channel: 'admin.channel', both: 'admin.bothKinds' } as const;
  search = signal('');
  kind = signal<Kind | ''>('');
  menu = signal<string | null>(null);
  dragging = signal<number | null>(null);
  name = '';
  editing?: Category;
  selected: Kind = 'video';
  duplicate = false;
  locked = false;

  rows = computed(() => this.catalog.items().map((item, index) => ({
    item, index, ...this.catalog.badge(item.id), label: this.catalog.label(item.id),
    count: this.content.items().filter(v => v.category === item.id).length
      + this.channels.items().filter(c => c.category === channelId(item.id)).length,
  })));

  filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.rows().filter(r => r.label.toLowerCase().includes(query)
      && (!this.kind() || r.item.kind === this.kind() || r.item.kind === 'both'));
  });
  pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / pageSize)));
  chosen = linkedSignal({ source: () => [this.search(), this.kind()], computation: () => 1 });
  page = computed(() => Math.min(this.chosen(), this.pages()));
  offset = computed(() => (this.page() - 1) * pageSize);
  visibleRows = computed(() => this.filtered().slice(this.offset(), this.offset() + pageSize));

  private save(items: Category[]) {
    const saved = this.catalog.save(items);
    if (saved !== false) return saved;
    alert(this.t('admin.saveFailed'));
    return false;
  }

  toggle(item: Category) {
    this.save(this.catalog.items().map(c => c === item ? { ...c, visible: !c.visible } : c));
  }

  async move(from: number | null, to: number) {
    this.dragging.set(null);
    const items = [...this.catalog.items()];
    if (from === null || from === to || !items[to]) return;
    items.splice(to, 0, items.splice(from, 1)[0]);
    const saved = this.save(items);
    if (typeof saved === 'boolean' ? saved : await saved) {
      const index = this.filtered().findIndex(r => r.index === to);
      this.chosen.set(Math.floor(index / pageSize) + 1);
    }
  }

  open(dialog: HTMLDialogElement, item?: Category, count = 0) {
    this.editing = item;
    this.name = item ? this.catalog.label(item.id) : '';
    this.selected = item?.kind ?? 'video';
    this.locked = count > 0;
    this.duplicate = false;
    dialog.showModal();
  }

  async submit(dialog: HTMLDialogElement) {
    const name = this.name.trim();
    if (!name) return;
    this.duplicate = this.rows().some(r => r.item !== this.editing && r.label.toLowerCase() === name.toLowerCase());
    if (this.duplicate) return;
    const items = [...this.catalog.items()];
    if (this.editing) {
      items[items.indexOf(this.editing)] = { ...this.editing, name, kind: this.selected };
    } else {
      items.push({ id: 'custom-' + Date.now(), name, kind: this.selected, visible: true });
    }
    const saved = this.save(items);
    if (!(typeof saved === 'boolean' ? saved : await saved)) return;
    if (!this.editing) {
      this.search.set('');
      this.kind.set('');
      this.chosen.set(this.pages());
    }
    dialog.close();
  }

  remove(item: Category) {
    if (confirm(this.t('admin.deleteCategory', { name: this.catalog.label(item.id) }))) {
      this.save(this.catalog.items().filter(c => c !== item));
    }
  }
}
