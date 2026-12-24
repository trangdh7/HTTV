import { CategoryService } from '../categories/category.service';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import type { Key } from '../../i18n/types';
import { PlayerService } from '../../player/player.service';
import { IconComponent } from '../../shared/icon.component';
import { AdminPagerComponent } from '../pager/admin-pager.component';
import { ChannelLogoComponent } from './channel-logo.component';
import { ChannelService } from './channel.service';
import { AdminChannel, Health } from './channels.data';
import { ChannelFormModalComponent } from './form-modal/channel-form-modal.component';

const HEALTH: Record<Health, Key> = {
  ok: 'admin.healthOk',
  warn: 'admin.healthWarn',
  unknown: 'admin.healthUnknown',
};

const PAGE_SIZE = 10;

@Component({
  selector: 'app-admin-channels',
  imports: [IconComponent, ChannelLogoComponent, ChannelFormModalComponent, AdminPagerComponent],
  templateUrl: './admin-channels.component.html',
  styleUrl: './admin-channels.component.scss',
  host: {
    '(document:click)': 'menu.set(undefined)',
    '(document:keydown.escape)': 'menu.set(undefined)',
    '(window:scroll)': 'menu.set(undefined)',
  },
})
export class AdminChannelsComponent {
  catalog = inject(CategoryService);
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  channels = inject(ChannelService);
  private player = inject(PlayerService);
  categories = this.catalog.channels;
  sources = ['HLS', 'YouTube', 'MP4'];
  health = HEALTH;
  healthKeys = Object.keys(HEALTH) as Health[];

  search = signal('');
  category = signal('');
  source = signal('');
  status = signal('');

  filtered = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.channels.items().filter(
      (c) =>
        c.name.toLowerCase().includes(text) &&
        (!this.category() || c.category === this.category()) &&
        (!this.source() || c.source === this.source()) &&
        (!this.status() || c.health === this.status()),
    );
  });

  pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  // Đổi bộ lọc thì về trang đầu; xoá bớt kênh thì không để trang vượt quá số trang.
  private filters = computed(() => [this.search(), this.category(), this.source(), this.status()].join('|'));
  private chosenPage = linkedSignal({ source: this.filters, computation: () => 1 });
  page = computed(() => Math.min(this.chosenPage(), this.pages()));
  rows = computed(() => this.filtered().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));

  /** undefined: đóng; null: thêm mới; còn lại: đang sửa kênh đó. */
  editing = signal<AdminChannel | null | undefined>(undefined);
  /** Menu "thêm thao tác" đang mở và vị trí của nó trên màn hình. */
  menu = signal<{ channel: AdminChannel; top: number; right: number } | undefined>(undefined);
  dragging = signal<number | undefined>(undefined);

  go(page: number) {
    this.chosenPage.set(page);
  }

  /** Số kênh theo thứ tự trong toàn bộ danh sách, không đổi khi lọc. */
  number(channel: AdminChannel) {
    return String(this.channels.items().indexOf(channel) + 1).padStart(2, '0');
  }

  toggle(channel: AdminChannel) {
    this.channels.save({ ...channel, visible: !channel.visible });
  }

  openMenu(event: MouseEvent, channel: AdminChannel) {
    event.stopPropagation();
    if (this.menu()?.channel.id === channel.id) return this.menu.set(undefined);
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    // Gần đáy màn hình thì mở lên trên.
    const top = box.bottom + 180 > window.innerHeight ? box.top - 180 : box.bottom + 4;
    this.menu.set({ channel, top, right: document.documentElement.clientWidth - box.right });
  }

  watch(channel: AdminChannel) {
    this.player.open({ title: channel.name, meta: this.catalog.label(channel.category), color: channel.color, url: channel.url });
  }

  /** Đổi chỗ với kênh liền trước (-1) hoặc liền sau (1) trong danh sách đang lọc. */
  step(channel: AdminChannel, by: number) {
    const target = this.filtered()[this.filtered().indexOf(channel) + by];
    if (target) this.channels.move(channel.id, target.id);
  }

  remove(channel: AdminChannel) {
    if (confirm(this.t('admin.confirmDelete', { name: channel.name }))) this.channels.remove(channel.id);
  }

  dragStart(event: DragEvent, id: number) {
    const row = (event.target as HTMLElement).closest('tr')!;
    event.dataTransfer!.setData('text/plain', String(id));
    event.dataTransfer!.setDragImage(row, 24, row.offsetHeight / 2);
    this.dragging.set(id);
  }

  dragOver(event: DragEvent) {
    // Chỉ nhận thả khi đang kéo một kênh, không nhận file hay chữ kéo từ ngoài.
    if (this.dragging() !== undefined) event.preventDefault();
  }

  drop(event: DragEvent, target: number) {
    event.preventDefault();
    const id = this.dragging();
    if (id !== undefined) this.channels.move(id, target);
    this.dragging.set(undefined);
  }
}
