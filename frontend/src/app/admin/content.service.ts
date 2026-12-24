import { Injectable, signal } from '@angular/core';
import { LOCAL_PREFIX, deleteVideo } from '../player/video-store';
import type { Content } from './dashboard/dashboard.data';
import { LIBRARY } from './library/library.data';

const KEY = 'demo-library';
// Khoá cũ chỉ chứa nội dung tự thêm; đọc một lần để không mất.
const OLD_KEY = 'demo-content';

export interface SavedContent extends Content {
  url: string;
  showOnHome: boolean;
  description: string;
}

export type LibraryItem = Content & Partial<SavedContent> & { id: number };

function read(key: string): Content[] | null {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

function load(): LibraryItem[] {
  const list = read(KEY) ?? [...(read(OLD_KEY) ?? []), ...LIBRARY];
  return list.map((item, i) => ({ id: i + 1, ...item }));
}

// Bản demo: thư viện chỉ lưu trên trình duyệt này, chưa gửi lên backend.
@Injectable({ providedIn: 'root' })
export class ContentService {
  /** Mới nhất đứng đầu. */
  items = signal(load());

  /** Trả về false nếu trình duyệt không còn chỗ lưu. */
  add(item: SavedContent): boolean {
    const id = Math.max(0, ...this.items().map((i) => i.id)) + 1;
    return this.set([{ ...item, id }, ...this.items()]);
  }

  setStatus(id: number, status: Content['status']) {
    this.set(this.items().map((i) => (i.id === id ? { ...i, status, scheduledAt: undefined } : i)));
  }

  remove(item: LibraryItem) {
    if (this.set(this.items().filter((i) => i.id !== item.id)) && item.url?.startsWith(LOCAL_PREFIX)) {
      void deleteVideo(item.url);
    }
  }

  private set(list: LibraryItem[]): boolean {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      return false;
    }
    this.items.set(list);
    return true;
  }
}
