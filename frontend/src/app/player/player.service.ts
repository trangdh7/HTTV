import { Injectable, effect, signal } from '@angular/core';

export interface Program {
  title: string;
  meta: string;
  color: string;
  image?: string;
  /** Liên kết video để phát; không có thì popup cho chọn file từ máy. */
  url?: string;
  /** Nhãn nhỏ đè trên ảnh, ví dụ ngày giờ phát sóng. */
  badge?: string;
}

const STORAGE_KEY = 'watchlist';

function load(): Map<string, Program> {
  try {
    const list: Program[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return new Map(list.map((p) => [p.title, p]));
  } catch {
    return new Map();
  }
}

@Injectable({ providedIn: 'root' })
export class PlayerService {
  /** Chương trình đang mở trong popup; undefined là đang đóng. */
  current = signal<Program | undefined>(undefined);
  // Danh sách xem: lưu trên trình duyệt này, chưa gửi lên backend.
  saved = signal(load());
  history = signal<Program[]>([]);

  constructor() {
    effect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.saved().values()])));
  }

  suggestions: Program[] = [
    { title: 'Everton – Brighton', meta: 'K+SPORT2 · content.epl', color: '#1d4e7a' },
    { title: 'UFC 319 · Du Plessis – Chimaev', meta: 'K+SPORT2 · UFC', color: '#444444' },
    { title: 'content.phoHanoi', meta: 'K+CINE · content.documentary', color: '#8a3b12' },
    { title: 'The Last of Us · content.season2', meta: 'HBO GO · content.series', color: '#1f4d3a' },
    { title: 'Man City – Liverpool', meta: 'K+SPORT1 · content.epl', color: '#7a0c14' },
  ];

  open(program: Program) {
    this.current.set(program);
    this.history.update(list => [program, ...list.filter(p => p.title !== program.title)].slice(0, 20));
  }

  close() {
    this.current.set(undefined);
  }

  toggle(program: Program) {
    this.saved.update((old) => {
      const next = new Map(old);
      if (!next.delete(program.title)) next.set(program.title, program);
      return next;
    });
  }
}
