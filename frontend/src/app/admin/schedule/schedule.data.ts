export interface ScheduleEvent {
  id: number;
  title: string;
  /** Giải đấu, vòng… Đoạn nào là khoá thì được dịch. */
  note: string;
  /** Ngày bắt đầu, 'YYYY-MM-DD' theo giờ Việt Nam. */
  date: string;
  /** Giờ Việt Nam 'HH:mm'. Giờ kết thúc không lớn hơn giờ bắt đầu nghĩa là sang ngày hôm sau. */
  start: string;
  end: string;
  /** Id trong danh sách kênh của admin. */
  channelId: number;
  color: string;
  image?: string;
  /** Video lấy từ thư viện. */
  videoId?: number | null;
  /** Link trực tiếp hoặc file tải lên, dùng khi không chọn từ thư viện. */
  url?: string | null;
  /** Chỉ có khi chạy với API: link máy chủ cho phép phát. */
  playUrl?: string | null;
  /** Chỉ có khi chạy với API. */
  status?: string;
}

const OFFSET = '+07:00';

/** Cộng `days` ngày vào một ngày 'YYYY-MM-DD'. */
export function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Ngày hôm nay theo giờ Việt Nam. */
export function today(now = Date.now()): string {
  return new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
}

export const nextDay = (e: Pick<ScheduleEvent, 'start' | 'end'>) => e.end <= e.start;

export type EventStatus = 'ended' | 'live' | 'upcoming';

export function status(e: ScheduleEvent, now: number): EventStatus {
  if (now < Date.parse(`${e.date}T${e.start}:00${OFFSET}`)) return 'upcoming';
  const end = nextDay(e) ? addDays(e.date, 1) : e.date;
  return now < Date.parse(`${end}T${e.end}:00${OFFSET}`) ? 'live' : 'ended';
}

// Dữ liệu mẫu theo bản thiết kế. Ngày tính từ hôm nay để lịch lúc nào cũng có sự kiện.
type Sample = [day: number, start: string, end: string, channelId: number, title: string, note: string, color: string];

const EPL = 'content.epl · admin.round2';

const SAMPLES: Sample[] = [
  [-5, '19:00', '21:00', 1, 'Aston Villa – Newcastle', EPL, '#671e47'],
  [-4, '18:30', '20:30', 1, 'Brighton – Fulham', EPL, '#1d4e7a'],
  [-4, '21:00', '23:00', 2, 'Everton – Wolves', EPL, '#17408b'],
  [-2, '20:00', '22:00', 2, 'LIV Golf Michigan', 'admin.golf', '#0f5132'],
  [-1, '19:30', '21:30', 1, 'Liverpool – Bournemouth', EPL, '#a4161a'],
  [-1, '22:00', '00:00', 2, 'Sunderland – Burnley', EPL, '#8a1020'],
  [0, '02:00', '04:00', 1, 'West Ham – Chelsea', EPL, '#5b2333'],
  [0, '18:30', '20:30', 1, 'Man City – Tottenham', EPL, '#1d4e7a'],
  [0, '21:00', '23:00', 2, 'LIV Golf Michigan', 'admin.golf', '#0f5132'],
  [0, '21:00', '23:00', 1, 'Brentford – Aston Villa', EPL, '#8a1020'],
  [0, '23:30', '01:30', 1, 'Arsenal – Leeds United', EPL, '#a4161a'],
  [1, '20:00', '22:00', 1, 'Crystal Palace – Nottingham', EPL, '#17408b'],
  [1, '22:30', '00:30', 1, 'Man United – Arsenal', EPL, '#a4161a'],
];

export function sampleEvents(): ScheduleEvent[] {
  const now = today();
  return SAMPLES.map(([day, start, end, channelId, title, note, color], i) => ({
    id: i + 1,
    date: addDays(now, day),
    start,
    end,
    channelId,
    title,
    note,
    color,
  }));
}
