import { Injectable, signal } from '@angular/core';
import { ScheduleEvent, sampleEvents } from './schedule.data';

const KEY = 'demo-schedule';

function load(): ScheduleEvent[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(list) ? list : sampleEvents();
  } catch {
    return sampleEvents();
  }
}

// Bản demo: lịch phát sóng chỉ lưu trên trình duyệt này, chưa gửi lên backend.
@Injectable({ providedIn: 'root' })
export class ScheduleService {
  items = signal(load());

  /** Sự kiện đã có id thì sửa, chưa có thì thêm mới. Trả về false nếu trình duyệt không còn chỗ lưu. */
  save(event: Omit<ScheduleEvent, 'id'> & { id?: number }): boolean {
    const list = this.items();
    const id = event.id ?? Math.max(0, ...list.map((e) => e.id)) + 1;
    const next = { ...event, id };
    return this.set(event.id ? list.map((e) => (e.id === id ? next : e)) : [...list, next]);
  }

  remove(id: number) {
    this.set(this.items().filter((e) => e.id !== id));
  }

  private set(list: ScheduleEvent[]): boolean {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      return false;
    }
    this.items.set(list);
    return true;
  }
}
