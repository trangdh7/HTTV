import type { Key } from '../../i18n/types';

// Dữ liệu mẫu theo bản thiết kế. Có backend thật thì thay bằng gọi API.
// Muốn dùng ảnh thật: chép vào public/ rồi điền đường dẫn vào `image`.
export interface Media {
  title: string;
  color: string;
  image?: string;
}

export interface LiveEvent extends Media {
  channel: string;
  meta: string;
  /** Phần trăm đã phát. */
  progress: number;
}

export interface Upcoming extends Media {
  time: string;
  channel: string;
}

export interface Content extends Media {
  category: string;
  source: 'HLS' | 'YouTube' | 'MP4';
  status: 'live' | 'scheduled' | 'published' | 'draft';
  updated: string;
  duration?: string;
  /** Giờ phát đã lên lịch, ví dụ '21:00 · 23/08'. */
  scheduledAt?: string;
}

export const LIVE: LiveEvent = {
  title: 'Man City – Tottenham',
  channel: 'K+SPORT1',
  meta: 'content.epl · admin.round2 · 18:30',
  progress: 33,
  color: '#1d4e7a',
};

export const UPCOMING: Upcoming[] = [
  { time: '21:00', title: 'LIV Golf Michigan', channel: 'K+SPORT2', color: '#0f5132' },
  { time: '21:00', title: 'Brentford – Aston Villa', channel: 'K+SPORT1', color: '#8a1020' },
  { time: '23:30', title: 'Arsenal – Leeds United', channel: 'K+SPORT1', color: '#a4161a' },
];
