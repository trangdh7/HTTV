import { online, rows, reload, upload, api, commit } from '../../remote';
import { Injectable, signal } from '@angular/core';
import { ScheduleEvent, sampleEvents } from './schedule.data';

const KEY = 'demo-schedule';

function load(): ScheduleEvent[] {
  if (online) return rows<ScheduleEvent>('schedule').map(e=>({...e,id:Number(e.id),channelId:Number(e.channelId)}));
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
  save(event: Omit<ScheduleEvent, 'id'> & { id?: number }){
    if (online) return commit(async()=>{
      const {id,image,...data}=event;
      const old = rows<ScheduleEvent & {videoId:number|null;status:string}>('schedule').find(e=>Number(e.id)===id);
      await api(id ? 'schedule/'+id : 'schedule',id?'PUT':'POST',
        {...data, image:await upload(image),status:old?.status,videoId:old?.videoId ? Number(old.videoId):null});
      await reload('schedule');
      this.items.set(load());
    });
    const list = this.items();
    const id = event.id ?? Math.max(0, ...list.map((e) => e.id)) + 1;
    const next = { ...event, id };
    return this.set(event.id ? list.map((e) => (e.id === id ? next : e)) : [...list, next]);
  }

  remove(id: number) {
    if (online) return void commit(async()=>{
      await api('schedule/'+id,'DELETE');
      this.items.update(all=>all.filter(e=>e.id!==id));
    });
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
