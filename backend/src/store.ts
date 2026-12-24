import { Show, ShowInput } from './types';

const seed: ShowInput[] = [
  { title: 'Chuyện Phố Đêm', genre: 'Drama', description: 'Những câu chuyện đời thường sau 10 giờ tối.', year: 2024, rating: 8.2 },
  { title: 'Bếp Nhà Vui', genre: 'Ẩm thực', description: 'Các gia đình thi nấu món quê.', year: 2025, rating: 7.6 },
  { title: 'Đường Đua Tri Thức', genre: 'Gameshow', description: 'Sinh viên so tài kiến thức theo đội.', year: 2023, rating: 8.8 },
];

// Lưu trong bộ nhớ: dữ liệu mất khi khởi động lại server. Thay bằng DB khi cần.
export function createStore() {
  let nextId = 1;
  const shows: Show[] = seed.map((s) => ({ id: nextId++, ...s }));

  return {
    list(q = '', genre = ''): Show[] {
      const term = q.trim().toLowerCase();
      return shows.filter(
        (s) => (!term || s.title.toLowerCase().includes(term)) && (!genre || s.genre === genre),
      );
    },
    genres: (): string[] => [...new Set(shows.map((s) => s.genre))].sort(),
    get: (id: number) => shows.find((s) => s.id === id),
    create(input: ShowInput): Show {
      const show = { id: nextId++, ...input };
      shows.push(show);
      return show;
    },
    update(id: number, input: ShowInput): Show | undefined {
      const index = shows.findIndex((s) => s.id === id);
      if (index < 0) return undefined;
      return (shows[index] = { id, ...input });
    },
    remove(id: number): boolean {
      const index = shows.findIndex((s) => s.id === id);
      if (index < 0) return false;
      shows.splice(index, 1);
      return true;
    },
  };
}

export type Store = ReturnType<typeof createStore>;
