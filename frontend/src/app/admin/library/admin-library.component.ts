import { CategoryService } from '../categories/category.service';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { background } from '../../home/tile';
import { I18nService } from '../../i18n/i18n.service';
import type { Key } from '../../i18n/types';
import { PlayerService } from '../../player/player.service';
import { IconComponent } from '../../shared/icon.component';
import { ContentService, LibraryItem } from '../content.service';
import type { Content } from '../dashboard/dashboard.data';
import { AdminPagerComponent } from '../pager/admin-pager.component';
import { QuickAddModalComponent } from '../quick-add/modal/quick-add-modal.component';

type Status = Content['status'];

const STATUS: Record<Status, Key> = {
  live: 'admin.live',
  scheduled: 'admin.scheduled',
  published: 'admin.published',
  draft: 'admin.draft',
};

const PAGE_SIZE = 8;

@Component({
  selector: 'app-admin-library',
  imports: [IconComponent, AdminPagerComponent, QuickAddModalComponent],
  templateUrl: './admin-library.component.html',
  styleUrl: './admin-library.component.scss',
  host: {
    '(document:click)': 'menu.set(undefined)',
    '(document:keydown.escape)': 'menu.set(undefined)',
    '(window:scroll)': 'menu.set(undefined)',
  },
})
export class AdminLibraryComponent {
  catalog = inject(CategoryService);
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  background = background;
  content = inject(ContentService);
  private player = inject(PlayerService);
  statuses = STATUS;
  statusKeys = Object.keys(STATUS) as Status[];
  sources = ['HLS', 'YouTube', 'MP4'];
  categories = computed(() => [...new Set(this.content.items().map((i) => i.category))]);

  search = signal('');
  category = signal('');
  source = signal('');
  /** Dùng chung cho ô chọn trạng thái và các tab. */
  status = signal<Status | ''>('');
  adding = signal(false);
  menu = signal<{ item: LibraryItem; top: number; right: number } | undefined>(undefined);

  /** Lọc theo tên, danh mục, nguồn; chưa lọc trạng thái để còn đếm cho từng tab. */
  private matched = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.content.items().filter(
      (i) =>
        this.tr(i.title).toLowerCase().includes(text) &&
        (!this.category() || i.category === this.category()) &&
        (!this.source() || i.source === this.source()),
    );
  });
  tabs = computed(() => [
    { value: '' as const, label: 'admin.all' as Key, count: this.matched().length },
    ...this.statusKeys.map((s) => ({ value: s, label: STATUS[s], count: this.matched().filter((i) => i.status === s).length })),
  ]);
  filtered = computed(() => this.matched().filter((i) => !this.status() || i.status === this.status()));

  pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  private filters = computed(() => [this.search(), this.category(), this.source(), this.status()].join('|'));
  private chosenPage = linkedSignal({ source: this.filters, computation: () => 1 });
  page = computed(() => Math.min(this.chosenPage(), this.pages()));
  cards = computed(() => this.filtered().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));
  from = computed(() => (this.filtered().length ? (this.page() - 1) * PAGE_SIZE + 1 : 0));
  to = computed(() => (this.page() - 1) * PAGE_SIZE + this.cards().length);

  go(page: number) {
    this.chosenPage.set(page);
  }

  watch(item: LibraryItem) {
    this.player.open({
      title: item.title,
      meta: `${this.catalog.label(item.category)} · ${item.source}`,
      color: item.color,
      image: item.image,
      url: item.url,
    });
  }

  openMenu(event: MouseEvent, item: LibraryItem) {
    event.stopPropagation();
    if (this.menu()?.item.id === item.id) return this.menu.set(undefined);
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    // Gần đáy màn hình thì mở lên trên.
    const top = box.bottom + 140 > window.innerHeight ? box.top - 140 : box.bottom + 4;
    this.menu.set({ item, top, right: document.documentElement.clientWidth - box.right });
  }

  remove(item: LibraryItem) {
    if (confirm(this.t('admin.confirmDeleteVideo', { name: this.tr(item.title) }))) this.content.remove(item);
  }
}
