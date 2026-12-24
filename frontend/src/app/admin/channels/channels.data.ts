import type { MediaLink } from '../quick-add/media-link';


export type Health = 'ok' | 'warn' | 'unknown';

export interface AdminChannel {
  id: number;
  name: string;
  /** Màu nhãn trên logo K+. */
  color: string;
  /** Logo tải lên; không có thì vẽ nhãn theo tên. */
  logo?: string;
  category: string;
  source: MediaLink['source'];
  /** Dữ liệu mẫu chưa có liên kết thật. */
  url?: string;
  health: Health;
  visible: boolean;
}

// Dữ liệu mẫu theo bản thiết kế. Số kênh là thứ tự trong danh sách.
export const ADMIN_CHANNELS: AdminChannel[] = [
  { id: 1, name: 'K+ Sport 1', color: '#00804a', category: 'admin.sports', source: 'HLS', health: 'ok', visible: true },
  { id: 2, name: 'K+ Sport 2', color: '#00804a', category: 'admin.sports', source: 'HLS', health: 'ok', visible: true },
  { id: 3, name: 'K+ Cine', color: '#b01e8c', category: 'admin.movies', source: 'HLS', health: 'ok', visible: true },
  { id: 4, name: 'K+ Action', color: '#dd3820', category: 'admin.movies', source: 'HLS', health: 'warn', visible: true },
  { id: 5, name: 'K+ Kids', color: '#e59400', category: 'admin.kids', source: 'YouTube', health: 'ok', visible: true },
  { id: 6, name: 'K+ Live', color: '#d01028', category: 'admin.sports', source: 'HLS', health: 'unknown', visible: false },
];
