import { online, rows, reload, upload, api, commit, category, categoryId } from '../remote';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { LOCAL_PREFIX, deleteVideo } from '../player/video-store';
import type { Content } from './dashboard/dashboard.data';
import { LIBRARY } from './library/library.data';
import type { Access } from '../packages/plans';

const KEY = 'demo-library';
// Khoá cũ chỉ chứa nội dung tự thêm; đọc một lần để không mất.
const OLD_KEY = 'demo-content';

export interface SavedContent extends Content {
  url: string;
  showOnHome: boolean;
  description: string;
  /** Không có thì theo danh mục. */
  access?: 'free' | Access | null;
}

export type LibraryItem = Content & Partial<SavedContent> & { id: number; durationSeconds?:number };

function read(key: string): Content[] | null {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

function load(): LibraryItem[] {
  if (online) return rows<LibraryItem & {categoryId:number;mediaUrl:string;imageUrl:string;updatedAt:string}>('videos')
    .map(v=>({...v,id:Number(v.id),category:category(v.categoryId),url:v.mediaUrl ?? undefined,
      image:v.imageUrl ?? undefined,updated:new Date(v.updatedAt).toLocaleString()}));
  const list = read(KEY) ?? [...(read(OLD_KEY) ?? []), ...LIBRARY];
  return list.map((item, i) => ({ id: i + 1, ...item }));
}

@Injectable({ providedIn: 'root' })
export class ContentService {
  /** Mới nhất đứng đầu. */
  items = signal(load());

  constructor() {
    if (online) return;
    const sync = (event: StorageEvent) => {
      if (event.key === KEY && event.storageArea === localStorage) this.items.set(load());
    };
    window.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', sync));
  }

  /** Trả về false nếu trình duyệt không còn chỗ lưu. */
  add(item: SavedContent) {
    if (online) return commit(async()=>{
      const {title,category,source,status,color,image,url,description,showOnHome,access}=item;
      await api('videos','POST',{title,source,status,color,categoryId:categoryId(category),
        imageUrl:await upload(image),mediaUrl:url,description,showOnHome,access});
      await reload('videos');
      this.items.set(load());
    });
    const id = Math.max(0, ...this.items().map((i) => i.id)) + 1;
    return this.set([{ ...item, id }, ...this.items()]);
  }

  setStatus(id: number, status: Content['status']) {
    if (online) return void commit(async()=>{
      const v=this.items().find(i=>i.id===id)!;
      await api('videos/'+id,'PUT',{title:v.title,categoryId:categoryId(v.category),source:v.source,status,
        color:v.color,imageUrl:v.image,mediaUrl:v.url,description:v.description,showOnHome:v.showOnHome,access:v.access,
        durationSeconds:v.durationSeconds == null ? null : Number(v.durationSeconds)});
      await reload('videos');
      this.items.set(load());
    });
    this.set(this.items().map((i) => (i.id === id ? { ...i, status, scheduledAt: undefined } : i)));
  }

  remove(item: LibraryItem) {
    if (online) return void commit(async()=>{
      await api('videos/'+item.id,'DELETE');
      this.items.update(all=>all.filter(i=>i.id!==item.id));
    });
    if (this.set(this.items().filter((i) => i.id !== item.id)) && item.url?.startsWith(LOCAL_PREFIX)) {
      void deleteVideo(item.url);
    }
  }

  private set(list: LibraryItem[]): boolean {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      return false;
    }
    this.items.set(list);
    return true;
  }
}
