import { Injectable, signal } from '@angular/core';
import { ADMIN_CHANNELS, AdminChannel } from './channels.data';

const KEY = 'demo-channels';

function load(): AdminChannel[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(list) ? list : ADMIN_CHANNELS;
  } catch {
    return ADMIN_CHANNELS;
  }
}

// Bản demo: danh sách kênh chỉ lưu trên trình duyệt này, chưa gửi lên backend.
@Injectable({ providedIn: 'root' })
export class ChannelService {
  items = signal(load());

  /** Kênh đã có id thì sửa, chưa có thì thêm vào cuối. Trả về false nếu trình duyệt không còn chỗ lưu. */
  save(channel: Omit<AdminChannel, 'id'> & { id?: number }): boolean {
    const list = this.items();
    const id = channel.id ?? Math.max(0, ...list.map((c) => c.id)) + 1;
    const next = { ...channel, id };
    return this.set(channel.id ? list.map((c) => (c.id === id ? next : c)) : [...list, next]);
  }

  remove(id: number) {
    this.set(this.items().filter((c) => c.id !== id));
  }

  /** Đưa kênh `id` vào chỗ của kênh `target`. */
  move(id: number, target: number) {
    const list = [...this.items()];
    const from = list.findIndex((c) => c.id === id);
    const to = list.findIndex((c) => c.id === target);
    if (from < 0 || to < 0 || from === to) return;
    list.splice(to, 0, ...list.splice(from, 1));
    this.set(list);
  }

  private set(list: AdminChannel[]): boolean {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      return false;
    }
    this.items.set(list);
    return true;
  }
}
