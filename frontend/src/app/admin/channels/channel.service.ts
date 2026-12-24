import { online, rows, reload, upload, api, commit, category, categoryId } from '../../remote';
import { Injectable, signal } from '@angular/core';
import { ADMIN_CHANNELS, AdminChannel } from './channels.data';

const KEY = 'demo-channels';

function load(): AdminChannel[] {
  if (online) return rows<AdminChannel & {categoryId:number;logoUrl:string;streamUrl:string}>('channels').map(r=>{
    const code = category(r.categoryId);
    return {id:Number(r.id),name:r.name,source:r.source,category:code==='content.kids'?'admin.kids':code,
      color:r.color,logo:r.logoUrl ?? undefined,url:r.streamUrl ?? undefined,visible:r.visible,health:r.health};
  });
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return Array.isArray(list) ? list : ADMIN_CHANNELS;
  } catch {
    return ADMIN_CHANNELS;
  }
}

// Bản demo: danh sách kênh chỉ lưu trên trình duyệt này, chưa gửi lên backend.
@Injectable({ providedIn: 'root' })
export class ChannelService {
  items = signal(load());

  private async write(item:Omit<AdminChannel,'id'> & {id?:number},index:number) {
    const {name,source,visible,color,category,logo,url,id}=item;
    await api(id?'channels/'+id:'channels',id?'PUT':'POST',{
      name,source,visible,color,categoryId:categoryId(category),logoUrl:await upload(logo),streamUrl:url,sortOrder:index+1,
    });
  }

  /** Kênh đã có id thì sửa, chưa có thì thêm vào cuối. Trả về false nếu trình duyệt không còn chỗ lưu. */
  save(channel: Omit<AdminChannel, 'id'> & { id?: number }){
    const list = this.items();
    if (online) return commit(async()=>{
      await this.write(channel,channel.id ? list.findIndex(c=>c.id===channel.id) : list.length);
      await reload('channels');
      this.items.set(load());
    });
    const id = channel.id ?? Math.max(0, ...list.map((c) => c.id)) + 1;
    const next = { ...channel, id };
    return this.set(channel.id ? list.map((c) => (c.id === id ? next : c)) : [...list, next]);
  }

  remove(id: number) {
    if (online) return void commit(async()=>{
      await api('channels/'+id,'DELETE');
      this.items.update(all=>all.filter(c=>c.id!==id));
    });
    this.set(this.items().filter((c) => c.id !== id));
  }

  /** Đưa kênh `id` vào chỗ của kênh `target`. */
  move(id: number, target: number) {
    const list = [...this.items()];
    const from = list.findIndex((c) => c.id === id);
    const to = list.findIndex((c) => c.id === target);
    if (from < 0 || to < 0 || from === to) return;
    list.splice(to, 0, ...list.splice(from, 1));
    if (online) return void commit(async()=>{
      for (const [index,c] of list.entries()) await this.write(c,index);
      this.items.set(list);
    });
    this.set(list);
  }

  private set(list: AdminChannel[]): boolean {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      return false;
    }
    this.items.set(list);
    return true;
  }
}
