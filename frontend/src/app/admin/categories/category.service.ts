import { online, rows, reload, api, commit, categoryId } from '../../remote';
import { Injectable, computed, inject, signal } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import type { Key } from '../../i18n/types';
import type { IconName } from '../../shared/icon.component';

export type Kind = 'video' | 'channel' | 'both';
export interface Category {
  id: string;
  name?: string;
  kind: Kind;
  visible: boolean;
}

const storageKey = 'demo-categories';
const defaults: Record<string, [Kind, IconName, string, Key?]> = {
  'admin.football': ['video', 'trophy', '#70dfba'],
  'admin.racing': ['video', 'flag', '#ffb862'],
  'admin.martial': ['video', 'swords', '#ff6179'],
  'admin.golf': ['video', 'target', '#b5dc60'],
  'content.movies': ['video', 'video', '#c29aff', 'admin.cinema'],
  'content.documentary': ['video', 'film', '#70adff'],
  'content.kids': ['both', 'smile', '#ffda61'],
  'content.series': ['video', 'tv', '#70dfba'],
  'admin.sports': ['channel', 'trophy', '#70adff'],
  'admin.movies': ['channel', 'video', '#c29aff'],
};

// Keep the original channel and video IDs so existing records still match.
export function channelId(id: string) {
  return id === 'content.kids' ? 'admin.kids' : id;
}

function load(): Category[] {
  if (online) return rows<Category & {code:string}>('categories').map(c=>({id:c.code,kind:c.kind,visible:c.visible,name:c.name ?? undefined}));
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (Array.isArray(saved)) return saved;
  } catch { /* Use the sample categories. */ }
  return Object.entries(defaults).map(([id, [kind]]) => ({ id, kind, visible: true }));
}

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private tr = inject(I18nService).tr;
  items = signal(load());
  videos = computed(() => this.items().filter(c => c.kind !== 'channel' && c.visible).map(c => c.id));
  channels = computed(() => this.items().filter(c => c.kind !== 'video').map(c => channelId(c.id)));

  channelOptions(current?: string) {
    return this.items().filter(c => c.kind !== 'video' && (c.visible || channelId(c.id) === current))
      .map(c => channelId(c.id));
  }

  label = (key: string) => {
    const id = key === 'admin.kids' ? 'content.kids' : key;
    return this.items().find(c => c.id === id)?.name ?? this.tr(defaults[id]?.[3] ?? id);
  };

  badge(id: string): { icon: IconName; color: string } {
    return { icon: defaults[id]?.[1] ?? 'layers', color: defaults[id]?.[2] ?? '#70dfba' };
  }

  save(items: Category[]) {
    if (online) return commit(async()=>{
      const old = this.items();
      for (const item of old) {
        if (!items.some(c=>c.id===item.id)) await api('categories/'+categoryId(item.id),'DELETE');
      }
      for (const [index,item] of items.entries()) {
        if (old[index]===item) continue;
        const exists = old.some(c=>c.id===item.id);
        const def = defaults[item.id];
        await api(exists ? 'categories/'+categoryId(item.id) : 'categories',exists?'PUT':'POST',{
          code:item.id,name:item.name,nameKey:def?.[3] ?? item.id,kind:item.kind,visible:item.visible,
          icon:def?.[1],color:def?.[2],sortOrder:index+1,
        });
      }
      await reload('categories');
      this.items.set(load());
    });
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
      this.items.set(items);
      return true;
    } catch {
      return false;
    }
  }
}
