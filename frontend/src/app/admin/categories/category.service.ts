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
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
      this.items.set(items);
      return true;
    } catch {
      return false;
    }
  }
}
