import { online, remote, rows, reload, upload, api, commit } from '../../remote';
import { Injectable, signal } from '@angular/core';
import { LOCAL_PREFIX, deleteVideo } from '../../player/video-store';
import { ScheduleEvent, sampleEvents } from './schedule.data';

const KEY = 'demo-schedule';

function load(): ScheduleEvent[] {
  if (online) return rows<ScheduleEvent>('schedule').map(e=>({...e,id:Number(e.id),channelId:Number(e.channelId),
    videoId:e.videoId ? Number(e.videoId) : null}));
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

  constructor() {
    // Trang người dùng tự lấy lịch mới, khỏi phải tải lại trang khi quản trị viên vừa sửa.
    if (!online || remote.admin) return;
    setInterval(() => void this.refresh(), 20_000);
    window.addEventListener('focus', () => void this.refresh());
  }

  private async refresh() {
    // Mất mạng thì giữ lịch đang có, lần sau lấy lại.
    if (!(await reload('schedule').catch(() => undefined))) return;
    const next = load();
    // Không đổi thì không gán, để trình phát không bị dựng lại.
    if (JSON.stringify(next) !== JSON.stringify(this.items())) this.items.set(next);
  }

  /** Sự kiện đã có id thì sửa, chưa có thì thêm mới. Trả về false nếu trình duyệt không còn chỗ lưu. */
  save(event: Omit<ScheduleEvent, 'id'> & { id?: number }){
    if (online) return commit(async()=>{
      const {id,image,playUrl,status,...data}=event;
      const old = rows<ScheduleEvent>('schedule').find(e=>Number(e.id)===id);
      await api(id ? 'schedule/'+id : 'schedule',id?'PUT':'POST',
        {...data, image:await upload(image),status:old?.status,videoId:data.videoId ?? null,url:data.url ?? null});
      await reload('schedule');
      this.items.set(load());
    });
    const list = this.items();
    const id = event.id ?? Math.max(0, ...list.map((e) => e.id)) + 1;
    const next = { ...event, id };
    const old = list.find((e) => e.id === event.id);
    const saved = this.set(event.id ? list.map((e) => (e.id === id ? next : e)) : [...list, next]);
    if (saved && old?.url !== next.url) this.discard(old?.url);
    return saved;
  }

  remove(id: number) {
    if (online) return void commit(async()=>{
      await api('schedule/'+id,'DELETE');
      this.items.update(all=>all.filter(e=>e.id!==id));
    });
    const old = this.items().find((e) => e.id === id);
    if (this.set(this.items().filter((e) => e.id !== id))) this.discard(old?.url);
  }

  /** Xoá file đã tải lên trình duyệt khi không còn sự kiện nào dùng. */
  private discard(url?: string | null) {
    if (url?.startsWith(LOCAL_PREFIX)) void deleteVideo(url);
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
