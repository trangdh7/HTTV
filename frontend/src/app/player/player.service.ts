import { online, remote, rows, api, commit } from '../remote';
import { Injectable, effect, signal } from '@angular/core';

type Target = {type:'video'|'channel'|'event';targetId:number};
interface Viewing extends Target {id:number; title:string;image?:string;positionSeconds?:number}
type Media = {id:number;name?:string;title:string;color:string;streamUrl?:string;mediaUrl?:string;channelId?:number;videoId?:number};

function media(target:Target) {
  const name = target.type==='event' ? 'schedule' : target.type+'s';
  return rows<Media>(name).find(m=>Number(m.id)===Number(target.targetId));
}
function source(target:Target) {
  const item=media(target);
  if (item?.videoId) return media({type:'video',targetId:item.videoId})?.mediaUrl;
  if (item?.channelId) return media({type:'channel',targetId:item.channelId})?.streamUrl;
  return item?.streamUrl ?? item?.mediaUrl;
}
function identify(program:Program):Target|undefined {
  if (program.target) return program.target;
  for (const type of ['video','channel','event'] as const) {
    const list = rows<Media>(type==='event'?'schedule':type+'s');
    const item = list.find(r=>(r.name ?? r.title)===program.title);
    if (item) return {type,targetId:Number(item.id)};
  }
  return undefined;
}
function savedList(key:string):Program[] {
  return (rows<Viewing>(key) ?? []).map(r=>{
    const target = {type:r.type,targetId:Number(r.targetId)};
    return {title:r.title,image:r.image ?? undefined,meta:'',target,url:source(target),color:media(target)?.color ?? '#242631'};
  });
}

export interface Program {
  target?:Target;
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
  saved = signal(online ? new Map(savedList('watchlist').map(p=>[p.title,p])) : load());
  history = signal<Program[]>(online ? savedList('history') : []);

  constructor() {
    if (!online) effect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.saved().values()])));
  }

  suggestions: Program[] = [
    { title: 'Everton – Brighton', meta: 'K+SPORT2 · content.epl', color: '#1d4e7a' },
    { title: 'UFC 319 · Du Plessis – Chimaev', meta: 'K+SPORT2 · UFC', color: '#444444' },
    { title: 'content.phoHanoi', meta: 'K+CINE · content.documentary', color: '#8a3b12' },
    { title: 'The Last of Us · content.season2', meta: 'HBO GO · content.series', color: '#1f4d3a' },
    { title: 'Man City – Liverpool', meta: 'K+SPORT1 · content.epl', color: '#7a0c14' },
  ];

  open(program: Program) {
    if (online) {
      const target = identify(program);
      if (target) {
        program = {...program,target,url:source(target) ?? program.url};
        if (remote.user && !remote.admin) void this.record(target,this.position(target));
      }
    }
    this.current.set(program);
    this.history.update(list => [program, ...list.filter(p => p.title !== program.title)].slice(0, 20));
  }

  close() {
    this.current.set(undefined);
  }

  private position(target:Target) {
    return Number(rows<Viewing>('history')?.find(r=>r.type===target.type && Number(r.targetId)===target.targetId)?.positionSeconds ?? 0);
  }

  private async record(target:Target,positionSeconds:number) {
    const result=await api<Viewing>('history','PUT',{...target,positionSeconds}).catch(()=>null);
    if (result) remote.data.set('history',[result,...rows<Viewing>('history').filter(r=>r.id!==result.id)]);
  }

  resume(video:HTMLVideoElement) {
    const target=this.current()?.target;
    if (online && target && remote.user && Number.isFinite(video.duration)) {
      const point=this.position(target);
      if (point>0 && point<video.duration-3) video.currentTime=point;
    }
  }

  progress(video:HTMLVideoElement) {
    const target=this.current()?.target;
    if (online && remote.user && !remote.admin && target && Number.isFinite(video.currentTime)) {
      void this.record(target,Math.floor(video.currentTime));
    }
  }

  async toggle(program: Program) {
    if (online) {
      const target = identify(program);
      if (!remote.user || !target) return alert('Hãy đăng nhập và chọn nội dung có trong thư viện.');
      const ok = await commit(async()=>{
        const list=rows<Viewing>('watchlist');
        const old=list.find(r=>r.type===target.type && Number(r.targetId)===target.targetId);
        if (old) {
          await api('watchlist/'+old.id,'DELETE');
          remote.data.set('watchlist',list.filter(r=>r!==old));
        } else {
          const saved=await api<Viewing>('watchlist','PUT',target);
          remote.data.set('watchlist',[saved,...list]);
        }
      });
      if (ok) this.saved.set(new Map(savedList('watchlist').map(p=>[p.title,p])));
      return;
    }
    this.saved.update((old) => {
      const next = new Map(old);
      if (!next.delete(program.title)) next.set(program.title, program);
      return next;
    });
  }
}
