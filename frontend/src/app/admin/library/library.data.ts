import type { Content } from '../dashboard/dashboard.data';

// Dữ liệu mẫu theo bản thiết kế. Bốn mục đầu cũng là "Nội dung gần đây" ở trang tổng quan.
export const LIBRARY: Content[] = [
  { title: 'Man City – Tottenham', category: 'admin.football', source: 'HLS', status: 'live', updated: '19:04', color: '#1d4e7a' },
  { title: 'F1 · content.dutchGp', category: 'admin.racing', source: 'YouTube', status: 'published', updated: '18:42', color: '#8a3b12', duration: '08:36' },
  { title: 'UFC 319 · Du Plessis – Chimaev', category: 'admin.martial', source: 'YouTube', status: 'published', updated: '17:30', color: '#444444', duration: '12:17' },
  { title: 'content.devilMom', category: 'content.series', source: 'MP4', status: 'draft', updated: '16:20', color: '#6a125c', duration: '24:50' },
  { title: 'content.detectiveKien', category: 'content.movies', source: 'MP4', status: 'published', updated: '15:10', color: '#14453d', duration: '1:58:04' },
  { title: 'Arsenal · content.preMatch', category: 'admin.football', source: 'YouTube', status: 'published', updated: '14:02', color: '#a4161a', duration: '11:30' },
  { title: 'LIV Golf Michigan', category: 'admin.golf', source: 'HLS', status: 'scheduled', updated: '13:15', color: '#0f5132', scheduledAt: '21:00 · 23/08' },
  { title: 'content.wolfoo', category: 'content.kids', source: 'YouTube', status: 'published', updated: '11:48', color: '#a86b00', duration: '09:28' },
];
