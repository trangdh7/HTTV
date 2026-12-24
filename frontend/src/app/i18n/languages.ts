import { messages as en } from './en';
import type { Messages } from './types';
import { messages as vi } from './vi';

export interface Language {
  code: string;
  /** Tên viết bằng chính ngôn ngữ đó, hiện trong menu chọn. */
  name: string;
  /** Dùng để định dạng số, ngày tháng, ví dụ 'vi-VN', 'en-GB', 'ja-JP'. */
  locale: string;
  messages: Messages;
}

// Thêm ngôn ngữ: sao chép thư mục en/, dịch các file JSON rồi thêm một dòng ở đây.
export const LANGUAGES: Language[] = [
  { code: 'vi', name: 'Tiếng Việt', locale: 'vi-VN', messages: vi },
  { code: 'en', name: 'English', locale: 'en-GB', messages: en },
];
